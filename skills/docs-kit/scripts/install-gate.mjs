#!/usr/bin/env node
// Install the docs gate into a repo: scripts/docs-gate.mjs · .githooks/pre-commit (+ core.hooksPath) · CI (optional).
// Never overwrites existing files unless --force. Does not touch .docs-kit.json (written per repo by Claude).
// node install-gate.mjs <root> [--ci] [--no-git-hook] [--force] [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const root = path.resolve(args.find((a) => !a.startsWith('--')) || '.');
const opt = (k) => args.includes(k);
const here = path.dirname(new URL(import.meta.url).pathname);
const tpl = path.join(here, '..', 'templates');

const plan = [
  { from: path.join(here, 'docs-gate.mjs'), to: 'scripts/docs-gate.mjs' },
  ...(opt('--no-git-hook') ? [] : [{ from: path.join(tpl, 'githooks/pre-commit'), to: '.githooks/pre-commit', mode: 0o755 }]),
  ...(opt('--ci') ? [{ from: path.join(tpl, 'github/docs-gate.yml'), to: '.github/workflows/docs-gate.yml' }] : []),
];

const done = [];
for (const p of plan) {
  const dest = path.join(root, p.to);
  const exists = fs.existsSync(dest);
  const same = exists && fs.readFileSync(dest, 'utf8') === fs.readFileSync(p.from, 'utf8');
  if (same) { done.push(`= ${p.to} (already up to date)`); continue; }
  if (exists && !opt('--force')) { done.push(`! ${p.to} exists and differs — kept (use --force to replace)`); continue; }
  if (!opt('--dry-run')) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(p.from, dest);
    if (p.mode) fs.chmodSync(dest, p.mode);
  }
  done.push(`${exists ? '~' : '+'} ${p.to}`);
}

if (!opt('--no-git-hook')) {
  let current = '';
  try { current = execFileSync('git', ['-C', root, 'config', '--get', 'core.hooksPath'], { encoding: 'utf8' }).trim(); } catch { /* not set */ }
  if (!current) {
    if (!opt('--dry-run')) execFileSync('git', ['-C', root, 'config', 'core.hooksPath', '.githooks']);
    done.push('+ git config core.hooksPath .githooks (this clone only; teammates run: git config core.hooksPath .githooks)');
  } else if (current !== '.githooks') {
    done.push(`! core.hooksPath is "${current}" — left as is. Call "node scripts/docs-gate.mjs --staged" from that hook.`);
  } else done.push('= core.hooksPath is already .githooks');
}

if (!fs.existsSync(path.join(root, '.docs-kit.json'))) done.push('! no .docs-kit.json yet — the gate reports "no config" until it exists');
console.log((opt('--dry-run') ? '[dry run] ' : '') + `Installing the docs gate into ${root}`);
for (const d of done) console.log('  ' + d);
