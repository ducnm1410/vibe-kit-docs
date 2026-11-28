#!/usr/bin/env node
// Cài cổng docs vào một repo: scripts/docs-gate.mjs · .githooks/pre-commit (+ core.hooksPath) · CI (tuỳ chọn).
// Không ghi đè file đã có trừ khi --force. Không đụng .docs-kit.json (Claude viết theo repo thật).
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
  if (same) { done.push(`= ${p.to} (đã đúng bản mới)`); continue; }
  if (exists && !opt('--force')) { done.push(`! ${p.to} đã có và khác — giữ nguyên (thêm --force để thay)`); continue; }
  if (!opt('--dry-run')) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(p.from, dest);
    if (p.mode) fs.chmodSync(dest, p.mode);
  }
  done.push(`${exists ? '~' : '+'} ${p.to}`);
}

if (!opt('--no-git-hook')) {
  let current = '';
  try { current = execFileSync('git', ['-C', root, 'config', '--get', 'core.hooksPath'], { encoding: 'utf8' }).trim(); } catch { /* chưa đặt */ }
  if (!current) {
    if (!opt('--dry-run')) execFileSync('git', ['-C', root, 'config', 'core.hooksPath', '.githooks']);
    done.push('+ git config core.hooksPath .githooks (chỉ máy này; người khác chạy lại lệnh này hoặc: git config core.hooksPath .githooks)');
  } else if (current !== '.githooks') {
    done.push(`! core.hooksPath đang là "${current}" — không đổi. Gọi "node scripts/docs-gate.mjs --staged" từ hook đó.`);
  } else done.push('= core.hooksPath đã là .githooks');
}

if (!fs.existsSync(path.join(root, '.docs-kit.json'))) done.push('! chưa có .docs-kit.json — cổng sẽ báo "chưa có config" cho tới khi tạo');
console.log((opt('--dry-run') ? '[chạy khô] ' : '') + `Cài cổng docs vào ${root}`);
for (const d of done) console.log('  ' + d);
