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
