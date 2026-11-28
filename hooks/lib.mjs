// Dùng chung cho các hook của vibe-kit. Hook nào cũng im lặng (exit 0) khi repo không có .docs-kit.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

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

export function gateModule() {
  const root = process.env.CLAUDE_PLUGIN_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  return path.join(root, 'skills/docs-kit/scripts/docs-gate.mjs');
}

// Đường dẫn tương đối với gốc repo, chịu được symlink (macOS: /var ⇔ /private/var) và file đã xoá.
export function relToRoot(root, f) {
  const real = (p) => { try { return fs.realpathSync(p); } catch { try { return path.join(fs.realpathSync(path.dirname(p)), path.basename(p)); } catch { return p; } } };
  const abs = path.isAbsolute(f) ? real(f) : path.join(root, f);
  const rel = path.relative(real(root), abs);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : null;
}
