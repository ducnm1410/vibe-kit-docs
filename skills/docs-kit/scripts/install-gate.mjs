#!/usr/bin/env node
// Install the docs gate into a repo:
//   scripts/docs-gate.mjs  — the gate itself (copied, so git hooks and CI work without the plugin)
//   git hook               — written into the shared .git/hooks (every worktree), via `docs-gate.mjs --install-hook`;
//                            kind comes from .docs-kit.json `gitHook` (default pre-push; pre-commit; off)
//   CI (optional, --ci)    — .github/workflows/docs-gate.yml
// Never overwrites an existing, different workflow unless --force. Does not touch .docs-kit.json.
// node install-gate.mjs <root> [--ci] [--hook pre-push|pre-commit|off] [--force] [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2);
const root = path.resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--hook') || '.');
const opt = (k) => args.includes(k);
const hookArg = args.includes('--hook') ? args[args.indexOf('--hook') + 1] : null;
const here = path.dirname(fileURLToPath(import.meta.url));
const tpl = path.join(here, '..', 'templates');

const plan = [
  { from: path.join(here, 'docs-gate.mjs'), to: 'scripts/docs-gate.mjs' },
  ...(opt('--ci') ? [{ from: path.join(tpl, 'github/docs-gate.yml'), to: '.github/workflows/docs-gate.yml' }] : []),
];

const done = [];
for (const p of plan) {
  const dest = path.join(root, p.to);
  const exists = fs.existsSync(dest);
  const same = exists && fs.readFileSync(dest, 'utf8') === fs.readFileSync(p.from, 'utf8');
  if (same) { done.push(`= ${p.to} (already up to date)`); continue; }
  const ours = exists && p.to === 'scripts/docs-gate.mjs' && /docs-gate/.test(fs.readFileSync(dest, 'utf8'));
  if (exists && !ours && !opt('--force')) { done.push(`! ${p.to} exists and differs — kept (use --force to replace)`); continue; }
  if (!opt('--dry-run')) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(p.from, dest);
  }
  done.push(`${exists ? '~' : '+'} ${p.to}${ours ? ' (updated to the plugin version)' : ''}`);
}

let cfgHook = null;
try { cfgHook = JSON.parse(fs.readFileSync(path.join(root, '.docs-kit.json'), 'utf8')).gitHook || null; } catch { /* no / invalid config */ }
const kind = hookArg || cfgHook || 'pre-push';
if (kind === 'off') done.push('= git hook: off');
else if (opt('--dry-run')) done.push(`+ git hook: ${kind} in the shared .git/hooks (all worktrees)`);
else {
  try {
    const out = execFileSync('node', [path.join(root, 'scripts/docs-gate.mjs'), '--root', root, '--install-hook', kind], { encoding: 'utf8' });
    for (const l of out.split('\n').filter(Boolean)) done.push('+ ' + l.replace(/^docs-gate: /, 'git hook: '));
  } catch (e) {
    for (const l of String(e.stdout || e.message).split('\n').filter(Boolean)) done.push('! ' + l.replace(/^docs-gate: /, 'git hook: '));
  }
}

if (!fs.existsSync(path.join(root, '.docs-kit.json'))) done.push('! no .docs-kit.json yet — the gate reports "no config" until it exists');
console.log((opt('--dry-run') ? '[dry run] ' : '') + `Installing the docs gate into ${root}`);
for (const d of done) console.log('  ' + d);
console.log('  Teammates (once per clone): node scripts/docs-gate.mjs --install-hook');
