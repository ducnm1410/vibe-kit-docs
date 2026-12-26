// Shared helpers for vibe-kit hooks. Every hook exits silently (0) in a repo without .docs-kit.json, except that
// SessionStart also looks after a code map (codemap/) when there is one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { fileURLToPath, pathToFileURL } from 'node:url';
export async function readInput() {
  let raw = '';
  for await (const c of process.stdin) raw += c;
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

export function repoRoot(cwd) {
  try { return execFileSync('git', ['-C', cwd || process.cwd(), 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; }
}

export function sessionLog(sessionId) {
  const dir = path.join(os.tmpdir(), 'vibe-kit');
  fs.mkdirSync(dir, { recursive: true });
  const safe = String(sessionId || 'unknown').replace(/[^A-Za-z0-9_-]/g, '_');
  return path.join(dir, `${safe}.files`);
}

export function pluginPath(rel) {
  const root = process.env.CLAUDE_PLUGIN_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  return path.join(root, rel);
}

/** The docs gate, as a URL for import(): on Windows a bare C:\\… path is not a valid module specifier. */
export function gateModule() {
  return pathToFileURL(pluginPath('skills/docs-kit/scripts/docs-gate.mjs')).href;
}

// Path relative to the repo root; tolerates symlinks (macOS: /var ⇔ /private/var), Windows 8.3 short names
// (RUNNER~1 ⇔ runneradmin; only the native realpath expands them) and deleted files.
export function relToRoot(root, f) {
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { try { return path.join(fs.realpathSync.native(path.dirname(p)), path.basename(p)); } catch { return p; } } };
  const abs = path.isAbsolute(f) ? real(f) : path.join(root, f);
  const rel = path.relative(real(root), abs);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : null;
}

// ---------- docs changed outside Edit/Write (a script, a generator, git checkout…) ----------
// SessionStart records where the repo stood (HEAD + a hash of every file already dirty); the Stop hook then counts
// a doc as updated when it differs from that point, however it was written. Only docs are taken from git this way:
// the code the gate judges is still only what this session edited, so other sessions' code never blocks it.
export function baselinePath(sessionId) {
  return sessionLog(sessionId).replace(/\.files$/, '.base.json');
}

function gitOut(root, args) {
  try { return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 }); } catch { return null; }
}
const nulList = (s) => (s || '').split('\0').filter(Boolean);

/** Dirty + untracked files right now (repo-relative, forward slashes). */
function dirtyFiles(root) {
  const out = new Set();
  const entries = nulList(gitOut(root, ['status', '--porcelain', '-z', '--untracked-files=all']));
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    out.add(e.slice(3));
    if (e[0] === 'R' || e[0] === 'C') i++; // a rename carries its old path as the next entry
  }
  return [...out];
}

/** Files a shell command just wrote (sed -i, a heredoc, a formatter…), repo-relative. A file counts when it is dirty, or
 *  committed by that same command, and was written while the command ran. A long command (tests, a build) must also name
 *  the file, so what a parallel session saves meanwhile is not taken for this one's work. */
export function shellWrites(root, command, durationMs, now = Date.now()) {
  const ran = Number.isFinite(durationMs) ? durationMs : 0;
  const since = now - ran - 2000; // slack for the time it takes this hook to start
  const files = new Set(dirtyFiles(root));
  if (/\bcommit\b/.test(command)) for (const f of nulList(gitOut(root, ['log', `--since=@${Math.floor(since / 1000)}`, '--name-only', '--format=', '-z']))) files.add(f.trim());
  return [...files].filter((f) => {
    try { const st = fs.statSync(path.join(root, f)); if (!st.isFile() || st.mtimeMs < since) return false; } catch { return false; }
    return ran < 10_000 || command.includes(path.basename(f));
  });
}

function hashFiles(root, files) {
  const live = files.filter((f) => fs.existsSync(path.join(root, f)));
  if (!live.length) return {};
  let hashes = [];
  try {
    hashes = execFileSync('git', ['-C', root, 'hash-object', '--stdin-paths'], { input: live.join('\n') + '\n', encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }).trim().split('\n');
  } catch { return {}; }
  return Object.fromEntries(live.map((f, i) => [f, hashes[i]]));
}

/** Every glob that names a doc in a .docs-kit.json (after loadConfig filled the defaults). */
export function docGlobs(cfg) {
  return [...cfg.docs, ...cfg.always, ...cfg.rules.flatMap((r) => r.docs || [])];
}

/** Write the session's baseline once (a resumed or compacted session keeps its first one). Only files passing
 *  `keep` (the docs) are hashed, so a repo with a lot of dirty build output still starts fast. */
export function recordBaseline(root, sessionId, keep = () => true) {
  const p = baselinePath(sessionId);
  if (fs.existsSync(p)) return;
  const head = (gitOut(root, ['rev-parse', '--verify', '-q', 'HEAD']) || '').trim() || null;
  fs.writeFileSync(p, JSON.stringify({ root, head, dirty: hashFiles(root, dirtyFiles(root).filter(keep)) }));
}

/** Files that changed since the baseline (committed, staged, unstaged or new) and pass `keep`. [] without a baseline. */
export function changedSinceBaseline(root, sessionId, keep = () => true) {
  let base;
  try { base = JSON.parse(fs.readFileSync(baselinePath(sessionId), 'utf8')); } catch { return []; }
  const cand = new Set(dirtyFiles(root));
  if (base.head) for (const f of nulList(gitOut(root, ['diff', '--name-only', '-z', base.head]))) cand.add(f);
  const picked = [...cand].filter(keep);
  const before = base.dirty || {};
  const now = hashFiles(root, picked.filter((f) => f in before));
  return picked.filter((f) => !(f in before) || now[f] !== before[f]);
}
