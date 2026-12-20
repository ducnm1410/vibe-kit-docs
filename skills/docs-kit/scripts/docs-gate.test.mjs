import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
const spawnSyncNode = (args) => spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, DOCS_SKIP: '' } });
import { globToRegExp, matchAny, runGate, loadConfig, formatReport } from './docs-gate.mjs';

const GATE = fileURLToPath(new URL('./docs-gate.mjs', import.meta.url));

test('glob: ** · * · {a,b} · bare folder', () => {
  assert.ok(globToRegExp('api/**').test('api/a/b.ts'));
  assert.ok(globToRegExp('**/*.test.*').test('src/x/y.test.ts'));
  assert.ok(globToRegExp('**/*.test.*').test('y.test.ts'));
  assert.ok(!globToRegExp('src/*.ts').test('src/a/b.ts'));
  assert.ok(globToRegExp('src/*.{ts,tsx}').test('src/a.tsx'));
  assert.ok(globToRegExp('supabase/migrations').test('supabase/migrations/001.sql'));
  assert.ok(globToRegExp('CHANGELOG.md').test('CHANGELOG.md'));
  assert.ok(!globToRegExp('CHANGELOG.md').test('docs/CHANGELOG.md'));
  assert.ok(matchAny('a/b.c', ['x/**', 'a/*.c']));
});

const cfg = {
  code: ['src/**', 'api/**', 'db/**'],
  docs: ['**/*.md', 'docs/**'],
  ignore: ['**/*.test.*'],
  always: ['CHANGELOG.md'],
  rules: [
    { id: 'api', code: ['api/**'], docs: ['docs/API.md'], why: 'server requests changed' },
    { id: 'db', code: ['db/**'], docs: ['docs/DATA_MODEL.md', 'docs/DATABASE_CHANGES.md'] },
  ],
  stamp: { pattern: 'Last updated: (\\d{4}-\\d{2}-\\d{2})' },
};

function tmpRepo(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-'));
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), body);
  }
  return dir;
}

test('fails when api changes without the API doc and CHANGELOG', () => {
  const root = tmpRepo({});
  const r = runGate({ root, cfg, files: ['api/users.ts'], now: '2026-11-28' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.problems.map((p) => p.kind).sort(), ['always', 'rule']);
});

test('passes when doc and CHANGELOG change too; tests are not code', () => {
  const root = tmpRepo({ 'docs/API.md': '# API\n> Last updated: 2026-11-28\n', 'CHANGELOG.md': '# x' });
  assert.equal(runGate({ root, cfg, files: ['api/users.ts', 'docs/API.md', 'CHANGELOG.md'], now: '2026-11-28' }).ok, true);
  assert.equal(runGate({ root, cfg, files: ['api/users.test.ts'], now: '2026-11-28' }).ok, true);
});

test('one of several docs is enough for the db rule', () => {
  const root = tmpRepo({ 'docs/DATABASE_CHANGES.md': 'x', 'CHANGELOG.md': 'x' });
  assert.equal(runGate({ root, cfg, files: ['db/001.sql', 'docs/DATABASE_CHANGES.md', 'CHANGELOG.md'], now: '2026-11-28' }).ok, true);
});

test('stale stamp fails; broken link only warns', () => {
  const root = tmpRepo({ 'docs/API.md': '> Last updated: 2026-01-01\n[x](./NOPE.md) [y](https://a.b) [z](#h)\n' });
  const r = runGate({ root, cfg, files: ['docs/API.md'], now: '2026-11-28' });
  assert.equal(r.ok, false);
  assert.equal(r.problems[0].kind, 'stamp');
  assert.equal(r.warnings.length, 1);
  assert.match(formatReport(r), /2026-01-01/);
});

test('CLI: --files, DOCS_SKIP, missing config', () => {
  const root = tmpRepo({ '.docs-kit.json': JSON.stringify(cfg) });
  execFileSync('git', ['init', '-q'], { cwd: root });
  assert.ok(loadConfig(root));
  let code = 0;
  try { execFileSync('node', [GATE, '--root', root, '--files', 'api/a.ts'], { stdio: 'pipe' }); } catch (e) { code = e.status; }
  assert.equal(code, 1);
  const out = execFileSync('node', [GATE, '--root', root, '--files', 'api/a.ts'], { env: { ...process.env, DOCS_SKIP: 'color change only' }, encoding: 'utf8' });
  assert.match(out, /skipped/);
  const empty = tmpRepo({});
  execFileSync('git', ['init', '-q'], { cwd: empty });
  try { execFileSync('node', [GATE, '--root', empty], { stdio: 'pipe' }); code = 0; } catch (e) { code = e.status; }
  assert.equal(code, 2);
});

test('CLI: default mode reads uncommitted files', () => {
  const root = tmpRepo({ '.docs-kit.json': JSON.stringify(cfg), 'README.md': 'x' });
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', 'add', '.'], { cwd: root });
  execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', 'commit', '-qm', 'init'], { cwd: root });
  fs.mkdirSync(path.join(root, 'api'));
  fs.writeFileSync(path.join(root, 'api/new.ts'), 'x');
  const r = JSON.parse((() => { try { return execFileSync('node', [GATE, '--root', root, '--json'], { encoding: 'utf8' }); } catch (e) { return e.stdout; } })());
  assert.equal(r.ok, false);
});

// ---------- 0.3.0: date formats · git hooks · pre-push ----------
import { parseStampDate, dayIn, installHook, uninstallHook } from './docs-gate.mjs';

import { fileURLToPath } from 'node:url';
const G = ['-c', 'user.email=a@b', '-c', 'user.name=a', '-c', 'commit.gpgsign=false'];
const sh = (cwd, ...args) => execFileSync('git', [...G, ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

test('stamp: reads 28/11/2026, 28.11.2026, 2026/11/28; format override for US dates', () => {
  assert.equal(parseStampDate('28/11/2026'), '2026-11-28');
  assert.equal(parseStampDate('28.11.2026'), '2026-11-28');
  assert.equal(parseStampDate('2026/11/28'), '2026-11-28');
  assert.equal(parseStampDate('01/02/2026'), '2026-02-01');
  assert.equal(parseStampDate('01/02/2026', 'MM/DD/YYYY'), '2026-01-02');
  assert.equal(parseStampDate('hôm qua'), null);
  const root = tmpRepo({ 'docs/API.md': 'cập nhật 28/11/2026\n' });
  const c = { ...cfg, stamp: { pattern: 'cập nhật (\\d{1,2}/\\d{1,2}/\\d{4})' } };
  assert.equal(runGate({ root, cfg: c, files: ['docs/API.md'], now: '2026-11-28' }).ok, true);
  assert.equal(runGate({ root, cfg: c, files: ['docs/API.md'], now: '2026-11-29' }).ok, false);
});

test('stamp: a session past midnight is not told to re-date a doc last written yesterday; a doc written today still must say today', () => {
  const root = tmpRepo({ 'docs/API.md': '> Last updated: 2026-11-27\n' });
  const doc = path.join(root, 'docs/API.md');
  fs.utimesSync(doc, new Date(2026, 10, 27, 23, 50), new Date(2026, 10, 27, 23, 50)); // written 23:50 the day before
  assert.equal(runGate({ root, cfg, files: ['docs/API.md'], now: '2026-11-28' }).ok, true);
  fs.utimesSync(doc, new Date(2026, 10, 28, 0, 10), new Date(2026, 10, 28, 0, 10)); // written again after midnight
  assert.equal(runGate({ root, cfg, files: ['docs/API.md'], now: '2026-11-28' }).ok, false);
});

test('stamp.timeZone (or DOCS_TZ) sets which day "today" and the write day are, e.g. a UTC CI for docs dated in Vietnam', () => {
  const at = new Date('2026-11-27T20:00:00Z'); // 03:00 on the 28th in Vietnam, still the 27th in UTC
  assert.equal(dayIn(at, 'Asia/Ho_Chi_Minh'), '2026-11-28');
  assert.equal(dayIn(at, 'UTC'), '2026-11-27');
  const root = tmpRepo({ 'docs/API.md': '> Last updated: 2026-11-28\n' });
  fs.utimesSync(path.join(root, 'docs/API.md'), at, at);
  const tz = (timeZone) => ({ ...cfg, stamp: { ...cfg.stamp, timeZone } });
  assert.equal(runGate({ root, cfg: tz('Asia/Ho_Chi_Minh'), files: ['docs/API.md'], now: '2026-11-29' }).ok, true);
  assert.equal(runGate({ root, cfg: tz('UTC'), files: ['docs/API.md'], now: '2026-11-29' }).ok, false);
});

function gitRepo() {
  const root = tmpRepo({ '.docs-kit.json': JSON.stringify({ ...cfg, stamp: undefined }), 'README.md': 'x' });
  sh(root, 'init', '-q', '-b', 'main');
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(GATE, path.join(root, 'scripts/docs-gate.mjs'));
  sh(root, 'add', '.'); sh(root, 'commit', '-qm', 'init');
  return root;
}

test('install-hook: pre-push in the shared .git/hooks, works in every worktree, keeps an existing hook', () => {
  const root = gitRepo();
  const hooks = path.join(root, '.git/hooks');
  fs.writeFileSync(path.join(hooks, 'pre-push'), '#!/bin/sh\necho old-hook\n', { mode: 0o755 });
  const r = installHook(root, 'pre-push');
  assert.equal(r.ok, true);
  assert.match(fs.readFileSync(path.join(hooks, 'pre-push'), 'utf8'), /vibe-kit docs-gate hook/);
  assert.ok(fs.existsSync(path.join(hooks, 'pre-push.local')));
  // a worktree shares the same hook
  const wt = path.join(path.dirname(root), path.basename(root) + '-wt');
  sh(root, 'worktree', 'add', '-q', wt, '-b', 'feature');
  // the same folder, however it is spelled (Windows: 8.3 short names, forward slashes)
  assert.equal(fs.realpathSync.native(sh(wt, 'rev-parse', '--git-common-dir')), fs.realpathSync.native(path.join(root, '.git')));
  // reinstall is idempotent; uninstall restores the old hook
  assert.equal(installHook(root, 'pre-push').ok, true);
  uninstallHook(root);
  assert.equal(fs.readFileSync(path.join(hooks, 'pre-push'), 'utf8'), '#!/bin/sh\necho old-hook\n');
});

test('install-hook: migrates the old core.hooksPath=.githooks install; refuses a foreign hook manager', () => {
  const root = gitRepo();
  fs.mkdirSync(path.join(root, '.githooks'));
  fs.writeFileSync(path.join(root, '.githooks/pre-commit'), '#!/bin/sh\nnode scripts/docs-gate.mjs --staged\n');
  sh(root, 'config', 'core.hooksPath', '.githooks');
  const r = installHook(root, 'pre-push');
  assert.equal(r.ok, true);
  assert.equal((() => { try { return sh(root, 'config', '--get', 'core.hooksPath'); } catch { return ''; } })(), '');
  const other = gitRepo();
  sh(other, 'config', 'core.hooksPath', '.husky');
  assert.equal(installHook(other, 'pre-push').ok, false);
});

test('pre-push: judges the whole branch, so a TDD commit series passes once docs land in a later commit', () => {
  const root = gitRepo();
  sh(root, 'checkout', '-q', '-b', 'feature');
  fs.mkdirSync(path.join(root, 'api'));
  fs.writeFileSync(path.join(root, 'api/a.ts'), 'x'); sh(root, 'add', '.'); sh(root, 'commit', '-qm', 'test+code');
  const run = () => spawnSyncNode([GATE, '--root', root, '--push-base']);
  assert.equal(run().status, 1);
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'docs/API.md'), 'x'); fs.writeFileSync(path.join(root, 'CHANGELOG.md'), 'x');
  sh(root, 'add', '.'); sh(root, 'commit', '-qm', 'docs');
  assert.equal(run().status, 0);
});
