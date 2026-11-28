#!/usr/bin/env node
// docs-gate — cổng "đổi code thì phải sửa docs cùng lúc".
// Đọc .docs-kit.json ở gốc repo, lấy danh sách file đã đổi, kiểm:
//   1. rules   — file code khớp `code` ⇒ ít nhất một file trong `docs` cũng phải đổi
//   2. always  — có file code đổi ⇒ các file `always` (vd CHANGELOG.md) phải đổi
//   3. stamp   — doc vừa sửa có dòng ngày cập nhật ⇒ ngày đó phải là hôm nay
//   4. links   — link tương đối trong doc vừa sửa phải trỏ tới file có thật
// Không phụ thuộc thư viện ngoài. Node ≥ 18.
//
// Cách gọi:
//   node docs-gate.mjs                 # file đổi chưa commit (worktree + staged + untracked)
//   node docs-gate.mjs --staged        # chỉ file đã git add (dùng cho pre-commit)
//   node docs-gate.mjs --base <ref>    # so với một mốc (dùng cho CI: --base origin/main)
//   node docs-gate.mjs --files a,b,c   # danh sách file cho sẵn (hook Stop dùng)
//   node docs-gate.mjs --files-from <path>   # đọc danh sách file, mỗi dòng một file
//   thêm --json để in kết quả dạng JSON; --root <dir> để chỉ gốc repo.
// Bỏ qua có lý do: DOCS_SKIP="<lý do>" (hoặc biến đặt ở `skipEnv` trong config).
// Mã thoát: 0 = qua · 1 = trượt · 2 = không chạy được (thiếu config, không phải repo git…).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const CONFIG_FILE = '.docs-kit.json';

// ---------- glob ----------
export function globToRegExp(glob) {
  let g = glob.replace(/\\/g, '/');
  if (!/[*?{[]/.test(g)) g = g.replace(/\/$/, '') + '{,/**}'; // không wildcard ⇒ file hoặc cả thư mục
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

function today() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- checks ----------
export function runGate({ root, cfg, files, now = today() }) {
  const problems = [];
  const warnings = [];
  const norm = files.map((f) => f.replace(/\\/g, '/').replace(/^\.\//, ''));
  const changed = new Set(norm);
  const isCode = (f) => matchAny(f, cfg.code) && !matchAny(f, cfg.ignore) && !matchAny(f, cfg.docs) && f !== CONFIG_FILE;
  const codeChanged = norm.filter(isCode);
  const docsChanged = norm.filter((f) => matchAny(f, cfg.docs));

  // 1. rules
  for (const rule of cfg.rules) {
    const hits = codeChanged.filter((f) => matchAny(f, rule.code) && !matchAny(f, rule.ignore || []));
    if (!hits.length) continue;
    const touched = (rule.docs || []).filter((d) => [...changed].some((f) => matchAny(f, [d])));
    if (!touched.length) {
      problems.push({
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
    if (stamp && (!cfg.stamp.files || matchAny(f, cfg.stamp.files))) {
      const m = text.match(stamp);
      if (m && m[1] && m[1] !== now) {
        problems.push({ kind: 'stamp', doc: f, found: m[1], expected: now });
      }
    }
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

  return { ok: problems.length === 0, problems, warnings, codeChanged: codeChanged.length, docsChanged: docsChanged.length };
}

export function formatReport(res, { lang = 'vi' } = {}) {
  const out = [];
  if (res.ok) {
    out.push(`✓ docs-gate: qua (${res.codeChanged} file code đổi · ${res.docsChanged} doc đổi)`);
  } else {
    out.push(`✗ docs-gate: ${res.problems.length} chỗ docs chưa đi cùng code`);
    for (const p of res.problems) {
      if (p.kind === 'rule') {
        out.push(`  • [${p.rule}] đổi ${p.code.join(', ')}${p.more ? ` (+${p.more})` : ''}`);
        out.push(`      ⇒ phải sửa một trong: ${p.docs.join(' · ')}${p.why ? `  — ${p.why}` : ''}`);
      } else if (p.kind === 'always') {
        out.push(`  • có code đổi (${p.code.join(', ')}${p.more ? ` +${p.more}` : ''}) ⇒ phải cập nhật ${p.doc}`);
      } else if (p.kind === 'stamp') {
        out.push(`  • ${p.doc}: dòng ngày cập nhật ghi ${p.found}, phải là ${p.expected}`);
      }
    }
  }
  for (const w of res.warnings) out.push(`  ! ${w.doc}: link hỏng → ${w.target}`);
  void lang;
  return out.join('\n');
}

// ---------- CLI ----------
function parseArgs(argv) {
  const a = { json: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--json') a.json = true;
    else if (k === '--staged') a.staged = true;
    else if (k === '--base') a.base = argv[++i];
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
  if (!root) { console.error('docs-gate: không phải repo git'); process.exit(2); }
  const cfg = loadConfig(root);
  if (!cfg) { console.error(`docs-gate: chưa có ${CONFIG_FILE} ở ${root} — chạy /vibe-kit:docs-kit init`); process.exit(2); }
  const skipVar = cfg.skipEnv || 'DOCS_SKIP';
  if (process.env[skipVar]) {
    const msg = `docs-gate: bỏ qua — ${skipVar}="${process.env[skipVar]}"`;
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
  files ||= changedFiles(root, args);
  const res = runGate({ root, cfg, files });
  console.log(args.json ? JSON.stringify(res, null, 2) : formatReport(res));
  process.exit(res.ok ? 0 : 1);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) main().catch((e) => { console.error('docs-gate:', e.message); process.exit(2); });
