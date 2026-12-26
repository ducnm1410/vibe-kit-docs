#!/usr/bin/env node
// docs-gate — "when code changes, the matching docs must change in the same change set".
// Reads .docs-kit.json at the repo root, collects changed files, and checks:
//   1. rules   — a changed file matching `code` ⇒ at least one file in `docs` must also change
//   2. always  — any code changed ⇒ every `always` file (e.g. CHANGELOG.md) must change
//   3. stamp   — an edited doc with a "last updated" line ⇒ that date must be today, or the day the file was last
//                written (mtime), so a session that runs past midnight is not told to re-date yesterday's docs.
//                Days are local time, or `stamp.timeZone` / DOCS_TZ (e.g. a UTC CI for docs dated in Vietnam).
//   4. links   — relative links in edited docs must point at files that exist (warning only)
//   5. shape   — edited docs stay short and hold only their own kind of content: no history in a current-state doc,
//                no paragraph in a table cell, no notes on the date line (warning only; "shape": false turns it off)
//   A rule with "level": "warn" reminds instead of failing.
// No dependencies. Node ≥ 18.
//
// Usage:
//   node docs-gate.mjs                 # uncommitted changes (worktree + staged + untracked)
//   node docs-gate.mjs --staged        # only staged files (pre-commit)
//   node docs-gate.mjs --base <ref>    # everything since a ref (CI: --base origin/main)
//   node docs-gate.mjs --push-base     # this branch vs the default branch (the pre-push hook uses this)
//   node docs-gate.mjs --install-hook [pre-push|pre-commit]   # install the git hook (default: config `gitHook`, else pre-push)
//   node docs-gate.mjs --uninstall-hook
//   node docs-gate.mjs --files a,b,c   # an explicit list (the Stop hook uses this)
//   node docs-gate.mjs --files-from <path>   # one path per line
//   node docs-gate.mjs --shape         # check 5 over every doc in the repo (or --files a,b); needs no config, exits 0
//   add --json for JSON output; --root <dir> to point at a repo.
// Skip with a reason: DOCS_SKIP="<reason>" (or the variable named by `skipEnv` in the config).
// Exit codes: 0 = pass · 1 = fail · 2 = could not run (no config, not a git repo…).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

import { fileURLToPath } from 'node:url';
export const CONFIG_FILE = '.docs-kit.json';

// ---------- glob ----------
export function globToRegExp(glob) {
  let g = glob.replace(/\\/g, '/');
  if (!/[*?{[]/.test(g)) g = g.replace(/\/$/, '') + '{,/**}'; // no wildcard ⇒ the file itself or the whole folder
  let re = '';
  let i = 0;
  let inGroup = 0;
  while (i < g.length) {
    const c = g[i];
    if (c === '*') {
      if (g[i + 1] === '*') {
        const atStart = i === 0 || g[i - 1] === '/';
        const atEnd = i + 2 === g.length || g[i + 2] === '/';
        if (atStart && atEnd) {
          if (g[i + 2] === '/') { re += '(?:.*/)?'; i += 3; } else { re += '.*'; i += 2; }
          continue;
        }
        re += '.*'; i += 2; continue;
      }
      re += '[^/]*'; i++; continue;
    }
    if (c === '?') { re += '[^/]'; i++; continue; }
    if (c === '{') { re += '(?:'; inGroup++; i++; continue; }
    if (c === '}' && inGroup) { re += ')'; inGroup--; i++; continue; }
    if (c === ',' && inGroup) { re += '|'; i++; continue; }
    if ('.+^$()|[]\\'.includes(c)) { re += '\\' + c; i++; continue; }
    re += c; i++;
  }
  return new RegExp('^' + re + '$');
}

const cache = new Map();
export function matchAny(file, globs = []) {
  for (const g of globs) {
    let r = cache.get(g);
    if (!r) { r = globToRegExp(g); cache.set(g, r); }
    if (r.test(file)) return true;
  }
  return false;
}

// ---------- git ----------
function git(root, args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).trim();
}
function lines(s) { return s ? s.split('\n').map((x) => x.trim()).filter(Boolean) : []; }

// Base for "everything this push adds": merge-base with the remote default branch; on the default branch itself,
// its upstream. Returns null when nothing sensible is found (then the hook lets the push through).
export function pushBase(root) {
  const tryGit = (args) => { try { return git(root, args); } catch { return ''; } };
  const branch = tryGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  const def = (tryGit(['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD'])
    || ['origin/main', 'origin/master', 'main', 'master'].find((r) => tryGit(['rev-parse', '--verify', '-q', r]))) || '';
  const defName = def.replace(/^origin\//, '');
  if (def && branch !== defName) {
    const mb = tryGit(['merge-base', 'HEAD', def]);
    if (mb) return mb;
  }
  const up = tryGit(['rev-parse', '-q', '--verify', '@{u}']);
  return up || null;
}

export function changedFiles(root, mode) {
  if (mode.files) return mode.files;
  if (mode.staged) return lines(git(root, ['diff', '--cached', '--name-only', '--diff-filter=ACMRD']));
  if (mode.base) return lines(git(root, ['diff', '--name-only', '--diff-filter=ACMRD', `${mode.base}...HEAD`]));
  const out = new Set([
    ...lines(git(root, ['diff', '--name-only', '--diff-filter=ACMRD'])),
    ...lines(git(root, ['diff', '--cached', '--name-only', '--diff-filter=ACMRD'])),
    ...lines(git(root, ['ls-files', '--others', '--exclude-standard'])),
  ]);
  return [...out];
}

// ---------- config ----------
export function loadConfig(root) {
  const p = path.join(root, CONFIG_FILE);
  if (!fs.existsSync(p)) return null;
  const cfg = JSON.parse(fs.readFileSync(p, 'utf8'));
  cfg.rules ||= [];
  cfg.always ||= [];
  cfg.ignore ||= ['**/*.test.*', '**/*.spec.*', '**/__tests__/**', '**/*.md'];
  cfg.code ||= ['**/*'];
  cfg.docs ||= ['**/*.md', 'docs/**'];
  return cfg;
}

// "Last updated" dates in the formats people actually write. Returns YYYY-MM-DD or null.
// format: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'auto' (default: ISO, or day-first for d/m/y).
export function parseStampDate(raw, format = 'auto') {
  if (!raw) return null;
  const s = String(raw).trim();
  const p2 = (n) => String(n).padStart(2, '0');
  const ok = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${p2(m)}-${p2(d)}` : null);
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return ok(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const [a, b, y] = [+m[1], +m[2], +m[3]];
    const monthFirst = format === 'MM/DD/YYYY' || (format === 'auto' && b > 12 && a <= 12);
    return monthFirst ? ok(y, a, b) : ok(y, b, a);
  }
  return null;
}

/** The calendar day (YYYY-MM-DD) of a moment, in an IANA time zone or else local time. */
export function dayIn(d, timeZone) {
  if (timeZone) return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const stampZone = (cfg) => cfg?.stamp?.timeZone || process.env.DOCS_TZ || undefined;

// ---------- shape ----------
// Judges form, not wording, so it works in any language.
const SHAPE = {
  maxLine: 500, // characters in one line of text (about four sentences)
  maxCell: 200, // characters in one table cell
  maxLines: 500, // lines in a current-state doc: a mark to look again, not a maximum. false turns it off
  longOk: [], // docs somebody looked at and found long for a good reason
  // looked things up in, not read through: they grow with the number of routes, tables and commands
  reference: ['**/{*API*,api,api-*,*DATA_MODEL*,data-model,*COMMANDS*,commands}.md', '**/{api,data-model}/**'],
  // Docs that are meant to carry dates: logs, plans, specs, and the handoff block of the agent files.
  logs: ['**/{CHANGELOG,Changelog,changelog,HISTORY,RELEASES}*.md', '**/{*DECISIONS*,*decisions*,adr-*,ADR-*}.md', '**/{adr,ADR,decisions,specs,plans,archive}/**',
    '**/{*DATABASE_CHANGES*,*HANDOFF*,*handoff*,*PLAN*,*plan}.md', '**/{CLAUDE,AGENTS,GEMINI}.md'],
  ignore: ['**/node_modules/**', '**/SKILL.md', 'skills/**', '.claude/skills/**'], // prompts, not docs
};
const FULL_DATE = /(?<!\d)(?:20\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:[12]\d|3[01]|0?[1-9])|(?:[12]\d|3[01]|0?[1-9])[-/.](?:0?[1-9]|1[0-2])[-/.]20\d{2})(?!\d)/;
// dd.mm / dd/mm. Not a version ("node 22.12"), a ratio ("12/12"), an amount or a measurement.
const SHORT_DATE = /(?<![\d.,/$€v~^=:-]|(?:node|nodejs|npm|python|php|ruby|java|go|ubuntu|debian|postgres|postgresql|version)\s)(?!(\d\d)[./]\1)(?:0[1-9]|[12]\d|3[01])[./](?:0[1-9]|1[0-2])(?![\d/-]|\.\d|\s*(?:%|\$|€|USD|VND|ms|px|[KMG]B|s\b|x\b|×))/i;
const COUNT_CHANGE = /(?<![\d.,])\d{2,}\s*(?:→|⇒|⟶|->|=>)\s*\d{2,}(?![.,]?\d)/; // not a range like 0.0 → 1.0
const COMMIT = /`(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{7,40}`/;
const hasDate = (t) => FULL_DATE.test(t) || SHORT_DATE.test(t);

/** Findings for one doc: [{ kind, doc, line, lines, count, limit? }], one per kind. `old`: the text before an edit —
 *  lines already in it are not judged, nor is the file's length. */
export function lintShape(doc, text, cfg = {}, { old } = {}) {
  if (cfg?.shape === false) return [];
  const o = { ...SHAPE, ...(cfg?.shape || {}) };
  if (matchAny(doc, o.ignore)) return [];
  const isLog = matchAny(doc, o.logs);
  const stamp = cfg?.stamp?.pattern ? new RegExp(cfg.stamp.pattern) : null;
  const split = (t) => t.replace(/\n$/, '').split(/\r?\n/);
  const before = old === undefined ? null : new Set(split(old));
  const found = new Map();
  const add = (kind, line, limit) => {
    const f = found.get(kind) || { kind, shape: true, doc, line, lines: [], count: 0, ...(limit ? { limit } : {}) };
    f.count++;
    if (f.lines.length < 5) f.lines.push(line);
    found.set(kind, f);
  };
  const all = split(text);
  let fence = null;
  all.forEach((raw, i) => {
    const mark = raw.match(/^\s*(?:>\s*)*(`{3,}|~{3,})/)?.[1];
    if (mark && (!fence || mark.startsWith(fence))) { fence = fence ? null : mark; return; }
    if (fence || before?.has(raw)) return;
    const line = raw.replace(/\]\([^)]*\)/g, ']'); // link targets are neither prose nor history
    const m = stamp?.exec(line) || (i < 10 && /^>/.test(line) && FULL_DATE.exec(line));
    if (m) {
      const tail = line.slice(m.index + m[0].length);
      if (tail.length > 80 || hasDate(tail)) add('stamp-notes', i + 1);
      return;
    }
    if (/^\s*\|/.test(line)) {
      if (line.split(/(?<!\\)\|/).some((c) => c.trim().length > o.maxCell)) add('long-cell', i + 1, o.maxCell);
    } else if (line.length > o.maxLine) add('long-line', i + 1, o.maxLine);
    if (!isLog && (COMMIT.test(line) || ((t) => hasDate(t) || COUNT_CHANGE.test(t))(line.replace(/`[^`]*`/g, '``')))) add('history', i + 1);
  });
  if (!isLog && !before && o.maxLines && all.length > o.maxLines && !matchAny(doc, [...o.reference, ...o.longOk])) add('long-file', o.maxLines + 1, o.maxLines);
  return [...found.values()];
}

const SHAPE_TEXT = {
  history: () => 'dates, commits or before → after counts in a current-state doc — state what is true now; the change goes in the CHANGELOG, the reason in DECISIONS',
  'stamp-notes': () => 'the date line carries notes — keep only the date',
  'long-cell': (w) => `table cell over ${w.limit} characters — a cell is a phrase; move the detail below the table, or drop it`,
  'long-line': (w) => `line over ${w.limit} characters — cut it, or split it into short points`,
  'long-file': (w) => `over ${w.limit} lines — move what another doc owns, cut what only retells the code. All of it belongs here ⇒ keep it and list the file in shape.longOk. Split only parts that different people read`,
};
export function formatShape(w) {
  const more = w.count > 1 ? ` (${w.count} lines: ${w.lines.join(', ')}${w.count > w.lines.length ? ', …' : ''})` : '';
  return `${w.doc}:${w.line}: ${SHAPE_TEXT[w.kind](w)}${more}`;
}

// ---------- flows page ----------
/** Fingerprint of the flow docs a page is built from (build-flows.mjs); line endings do not count. */
export function flowsHash(root, dir = 'docs/flows') {
  const h = createHash('sha1');
  let files = [];
  try { files = fs.readdirSync(path.join(root, dir), { recursive: true }).map((f) => String(f).split(path.sep).join('/')); } catch { /* no flows yet */ }
  for (const f of files.filter((x) => /\.mdx?$/i.test(x) && !/(^|\/)_/.test(x)).sort()) h.update(`${f}\n${fs.readFileSync(path.join(root, dir, f), 'utf8').replace(/\r\n?/g, '\n')}\0`);
  return h.digest('hex');
}
export const pageHash = (html) => html.match(/<meta name="flows-source" content="([0-9a-f]{40})">/)?.[1] || null;

// ---------- checks ----------
export function runGate({ root, cfg, files, now = dayIn(new Date(), stampZone(cfg)) }) {
  const problems = [];
  const warnings = [];
  const norm = files.map((f) => f.replace(/\\/g, '/').replace(/^\.\//, ''));
  const changed = new Set(norm);
  const page = cfg.flows?.page ? path.posix.normalize(String(cfg.flows.page)) : null; // built from the flow docs: neither code nor a dated doc
  const isCode = (f) => f !== page && matchAny(f, cfg.code) && !matchAny(f, cfg.ignore) && !matchAny(f, cfg.docs) && f !== CONFIG_FILE;
  const codeChanged = norm.filter(isCode);
  const docsChanged = norm.filter((f) => matchAny(f, cfg.docs));

  // 1. rules
  for (const rule of cfg.rules) {
    const hits = codeChanged.filter((f) => matchAny(f, rule.code) && !matchAny(f, rule.ignore || []));
    if (!hits.length) continue;
    const touched = (rule.docs || []).filter((d) => [...changed].some((f) => matchAny(f, [d])));
    if (!touched.length) {
      (rule.level === 'warn' ? warnings : problems).push({
        kind: 'rule', rule: rule.id || rule.why || rule.docs.join(','),
        why: rule.why || '', code: hits.slice(0, 8), more: Math.max(0, hits.length - 8), docs: rule.docs,
      });
    }
  }

  // 2. always
  if (codeChanged.length) {
    for (const d of cfg.always) {
      if (![...changed].some((f) => matchAny(f, [d]))) {
        problems.push({ kind: 'always', doc: d, code: codeChanged.slice(0, 5), more: Math.max(0, codeChanged.length - 5) });
      }
    }
  }

  // 3. stamp + 4. links on changed docs that still exist
  const stamp = cfg.stamp && cfg.stamp.pattern ? new RegExp(cfg.stamp.pattern) : null;
  for (const f of docsChanged) {
    const abs = path.join(root, f);
    if (!fs.existsSync(abs) || !/\.(md|mdx|html)$/i.test(f)) continue;
    const text = fs.readFileSync(abs, 'utf8');
    if (stamp && f !== page && (!cfg.stamp.files || matchAny(f, cfg.stamp.files))) {
      const m = text.match(stamp);
      if (m && m[1]) {
        const found = parseStampDate(m[1], cfg.stamp.format || 'auto');
        if (!found) warnings.push({ kind: 'stamp-format', doc: f, raw: m[1] });
        // today, or the day the file was last written: a doc edited and dated before midnight keeps its date in a
        // session that runs on; a doc written today has today's mtime, so it must still say today.
        else if (found !== now && found !== dayIn(fs.statSync(abs).mtime, stampZone(cfg))) {
          problems.push({ kind: 'stamp', doc: f, found: m[1], expected: now });
        }
      }
    }
    if (/\.mdx?$/i.test(f)) warnings.push(...lintShape(f, text, cfg));
    if (cfg.checkLinks !== false && /\.mdx?$/i.test(f)) {
      const dir = path.dirname(abs);
      const re = /\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
      let m;
      while ((m = re.exec(text))) {
        let target = m[1];
        if (/^(?:[a-z]+:|#|\/\/|mailto:)/i.test(target) || target.startsWith('<')) continue;
        target = decodeURI(target.split('#')[0]);
        if (!target) continue;
        const t = target.startsWith('/') ? path.join(root, target) : path.join(dir, target);
        if (!fs.existsSync(t)) warnings.push({ kind: 'link', doc: f, target: m[1] });
      }
    }
  }

  // 5. the page built from the flow docs
  const flowsDir = String(cfg.flows?.dir || 'docs/flows').replace(/^\.\//, '').replace(/\/+$/, '');
  if (page && norm.some((f) => f === page || (f.startsWith(flowsDir + '/') && /\.mdx?$/i.test(f)))) {
    let built = null;
    try { built = pageHash(fs.readFileSync(path.join(root, page), 'utf8')); } catch { /* not built yet */ }
    if (built !== flowsHash(root, flowsDir)) warnings.push({ kind: 'page', doc: page });
  }

  return { ok: problems.length === 0, problems, warnings, codeChanged: codeChanged.length, docsChanged: docsChanged.length };
}

export function formatReport(res) {
  const out = [];
  if (res.ok) {
    out.push(`✓ docs-gate: passed (${res.codeChanged} code file(s) changed · ${res.docsChanged} doc(s) changed)`);
  } else {
    out.push(`✗ docs-gate: ${res.problems.length} place(s) where docs did not follow code`);
    for (const p of res.problems) {
      if (p.kind === 'rule') {
        out.push(`  • [${p.rule}] changed ${p.code.join(', ')}${p.more ? ` (+${p.more})` : ''}`);
        out.push(`      ⇒ update one of: ${p.docs.join(' · ')}${p.why ? `  — ${p.why}` : ''}`);
      } else if (p.kind === 'always') {
        out.push(`  • code changed (${p.code.join(', ')}${p.more ? ` +${p.more}` : ''}) ⇒ update ${p.doc}`);
      } else if (p.kind === 'stamp') {
        out.push(`  • ${p.doc}: "last updated" line says ${p.found}, expected ${p.expected}`);
      }
    }
  }
  for (const w of res.warnings) {
    if (w.shape) out.push(`  ! ${formatShape(w)}`);
    else if (w.kind === 'rule') out.push(`  ! [${w.rule}] changed ${w.code.join(', ')}${w.more ? ` (+${w.more})` : ''} — check ${w.docs.join(' · ')} still holds${w.why ? ` (${w.why})` : ''}`);
    else if (w.kind === 'page') out.push(`  ! ${w.doc}: missing or older than the flow docs — rebuild it (/vibe-kit:docs-kit page)`);
    else if (w.kind === 'stamp-format') out.push(`  ! ${w.doc}: can't read the date "${w.raw}" — set stamp.format in .docs-kit.json`);
    else out.push(`  ! ${w.doc}: broken link → ${w.target}`);
  }
  return out.join('\n');
}

// ---------- git hook ----------
const HOOK_MARK = 'vibe-kit docs-gate hook';
function hookScript(kind) {
  const run = kind === 'pre-push' ? 'node scripts/docs-gate.mjs --push-base' : 'node scripts/docs-gate.mjs --staged';
  const chain = kind === 'pre-push'
    ? 'input=$(cat)\nif [ -x "$hookdir/pre-push.local" ]; then printf \'%s\\n\' "$input" | "$hookdir/pre-push.local" "$@" || exit $?; fi'
    : 'if [ -x "$hookdir/pre-commit.local" ]; then "$hookdir/pre-commit.local" "$@" || exit $?; fi';
  return `#!/bin/sh
# ${HOOK_MARK} (${kind}) — written by "node scripts/docs-gate.mjs --install-hook"; edits are overwritten.
# Lives in the shared .git/hooks, so it runs in every worktree; silent where the gate or .docs-kit.json is missing.
# An existing hook was kept as ${kind}.local and runs first. Skip once with a reason: DOCS_SKIP="<reason>" git ${kind === 'pre-push' ? 'push' : 'commit'} …
hookdir=$(dirname "$0")
${chain}
[ -f scripts/docs-gate.mjs ] && [ -f .docs-kit.json ] || exit 0
command -v node >/dev/null 2>&1 || { echo "docs-gate: node not found — skipping"; exit 0; }
exec ${run}
`;
}

export function installHook(root, kind) {
  const tryGit = (args) => { try { return git(root, args); } catch { return ''; } };
  const notes = [];
  const common = path.resolve(root, tryGit(['rev-parse', '--git-common-dir']) || '.git');
  const hooksPath = tryGit(['config', '--get', 'core.hooksPath']);
  if (hooksPath) {
    const oldHook = path.join(root, hooksPath, 'pre-commit');
    const ours = fs.existsSync(oldHook) && /docs-gate/.test(fs.readFileSync(oldHook, 'utf8'));
    if (hooksPath.replace(/\/$/, '') === '.githooks' && ours) {
      tryGit(['config', '--unset', 'core.hooksPath']);
      notes.push('unset core.hooksPath=.githooks (old vibe-kit install; it applied to every worktree but only worked where .githooks existed)');
      notes.push('.githooks/pre-commit is no longer used — delete it in a commit when convenient');
    } else {
      return { ok: false, notes: [`core.hooksPath is "${hooksPath}" (another hook manager). Add "${kind === 'pre-push' ? 'node scripts/docs-gate.mjs --push-base' : 'node scripts/docs-gate.mjs --staged'}" to its ${kind} hook instead.`] };
    }
  }
  const dir = path.join(common, 'hooks');
  fs.mkdirSync(dir, { recursive: true });
  for (const k of ['pre-push', 'pre-commit']) {
    const f = path.join(dir, k);
    const isOurs = fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(HOOK_MARK);
    if (k === kind) {
      if (fs.existsSync(f) && !isOurs) {
        if (fs.existsSync(f + '.local')) return { ok: false, notes: [`${f} and ${f}.local both exist — merge them by hand, then rerun`] };
        fs.renameSync(f, f + '.local');
        notes.push(`kept the existing ${k} hook as ${k}.local (runs first)`);
      }
      fs.writeFileSync(f, hookScript(k), { mode: 0o755 });
      fs.chmodSync(f, 0o755);
      notes.push(`installed ${k} hook in ${path.relative(root, dir) || dir} (shared by all worktrees)`);
    } else if (isOurs) {
      fs.rmSync(f);
      if (fs.existsSync(f + '.local')) fs.renameSync(f + '.local', f);
      notes.push(`removed the old ${k} hook`);
    }
  }
  return { ok: true, notes };
}

export function uninstallHook(root) {
  const tryGit = (args) => { try { return git(root, args); } catch { return ''; } };
  const dir = path.join(path.resolve(root, tryGit(['rev-parse', '--git-common-dir']) || '.git'), 'hooks');
  const notes = [];
  for (const k of ['pre-push', 'pre-commit']) {
    const f = path.join(dir, k);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes(HOOK_MARK)) {
      fs.rmSync(f);
      if (fs.existsSync(f + '.local')) fs.renameSync(f + '.local', f);
      notes.push(`removed ${k} hook`);
    }
  }
  return { ok: true, notes: notes.length ? notes : ['no docs-gate hook installed'] };
}

// ---------- CLI ----------
function parseArgs(argv) {
  const a = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--json') a.json = true;
    else if (k === '--staged') a.staged = true;
    else if (k === '--base') a.base = argv[++i];
    else if (k === '--push-base') a.pushBase = true;
    else if (k === '--install-hook') { a.installHook = true; if (argv[i + 1] && !argv[i + 1].startsWith('--')) a.hookKind = argv[++i]; }
    else if (k === '--uninstall-hook') a.uninstallHook = true;
    else if (k === '--shape') a.shape = true;
    else if (k === '--root') a.root = argv[++i];
    else if (k === '--files') a.files = argv[++i].split(',').filter(Boolean);
    else if (k === '--files-from') a.filesFrom = argv[++i];
  }
  return a;
}

function findRoot(start) {
  try { return git(start, ['rev-parse', '--show-toplevel']); } catch { return null; }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const root = args.root ? path.resolve(args.root) : findRoot(process.cwd());
  if (!root) { console.error('docs-gate: not a git repository'); process.exit(2); }
  if (args.uninstallHook) {
    const r = uninstallHook(root);
    for (const n of r.notes) console.log('docs-gate: ' + n);
    process.exit(0);
  }
  const cfg = loadConfig(root);
  if (args.installHook) {
    const kind = args.hookKind || cfg?.gitHook || 'pre-push';
    if (kind === 'off') { console.log('docs-gate: gitHook is "off" in .docs-kit.json — no hook installed'); process.exit(0); }
    if (!['pre-push', 'pre-commit'].includes(kind)) { console.error(`docs-gate: unknown hook "${kind}" (pre-push | pre-commit | off)`); process.exit(2); }
    const r = installHook(root, kind);
    for (const n of r.notes) console.log('docs-gate: ' + n);
    process.exit(r.ok ? 0 : 1);
  }
  if (args.shape) {
    const c = cfg || {};
    const globs = c.docs || ['**/*.md', 'docs/**'];
    const all = args.files || lines(git(root, ['-c', 'core.quotePath=false', 'ls-files', '--cached', '--others', '--exclude-standard']));
    const docs = [...new Set(all)].filter((f) => /\.mdx?$/i.test(f) && matchAny(f, globs) && fs.existsSync(path.join(root, f)));
    const found = docs.flatMap((f) => lintShape(f, fs.readFileSync(path.join(root, f), 'utf8'), c));
    if (args.json) console.log(JSON.stringify(found, null, 2));
    else {
      for (const w of found) console.log('  ! ' + formatShape(w));
      console.log(`docs-gate: ${docs.length} doc(s) read · ${new Set(found.map((w) => w.doc)).size} to slim down`);
    }
    process.exit(0);
  }
  if (!cfg) { console.error(`docs-gate: no ${CONFIG_FILE} in ${root} — run /vibe-kit:docs-kit init`); process.exit(2); }
  const skipVar = cfg.skipEnv || 'DOCS_SKIP';
  if (process.env[skipVar]) {
    const msg = `docs-gate: skipped — ${skipVar}="${process.env[skipVar]}"`;
    console.log(args.json ? JSON.stringify({ ok: true, skipped: process.env[skipVar] }) : msg);
    process.exit(0);
  }
  let files;
  if (args.filesFrom) {
    files = fs.existsSync(args.filesFrom) ? lines(fs.readFileSync(args.filesFrom, 'utf8')) : [];
    const real = (p) => { try { return fs.realpathSync(p); } catch { try { return path.join(fs.realpathSync(path.dirname(p)), path.basename(p)); } catch { return p; } } };
    const rroot = real(root);
    files = [...new Set(files.map((f) => (path.isAbsolute(f) ? path.relative(rroot, real(f)) : f)).filter((f) => f && !f.startsWith('..')))];
  }
  if (args.pushBase) {
    const base = pushBase(root);
    if (!base) { console.log('docs-gate: no base branch found — skipping'); process.exit(0); }
    args.base = base;
  }
  files ||= changedFiles(root, args);
  const res = runGate({ root, cfg, files });
  console.log(args.json ? JSON.stringify(res, null, 2) : formatReport(res));
  process.exit(res.ok ? 0 : 1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main().catch((e) => { console.error('docs-gate:', e.message); process.exit(2); });
