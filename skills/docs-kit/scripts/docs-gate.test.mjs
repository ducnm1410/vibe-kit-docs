import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
const spawnSyncNode = (args) => spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, DOCS_SKIP: '' } });
import { globToRegExp, matchAny, runGate, loadConfig, formatReport, lintShape, formatShape } from './docs-gate.mjs';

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

// ---------- shape: does a doc hold only its own kind of content, briefly? ----------
const kinds = (r) => r.map((x) => x.kind).sort();

test('shape: history in a current-state doc is reported; the same text in a log is not', () => {
  const text = '# API\n> Last updated: 2026-11-28\n\nThere are 41 routes (14.03: 40 → 41).\n';
  assert.deepEqual(kinds(lintShape('docs/API.md', text, cfg)), ['history']);
  for (const log of ['CHANGELOG.md', 'docs/DECISIONS.md', 'docs/HANDOFF_LOG-2026-Q3.md', 'docs/specs/x.md', 'CLAUDE.md']) {
    assert.deepEqual(lintShape(log, text, cfg), [], log);
  }
});

test('shape: dates, commit hashes and before → after counts are history; versions, code and Mermaid are not', () => {
  const hist = (line) => kinds(lintShape('docs/API.md', line, cfg)).includes('history');
  for (const l of ['New since 14.03.', 'Moved on 2026-12-22.', 'Since `1a2b3c4` the sidebar is new.', 'Routes 30 ⇒ 28.', 'Changed 22/12/2026.']) assert.ok(hist(l), l);
  for (const l of ['Needs node 22.12 or Python 3.12.', 'Image `node:22.12-slim`.', 'Retry 2 times, 1 s then 4 s.', 'Open 24/7.', 'A ratio 0.0 → 1.0, steps 1 → 4.', 'Id `1234567` is a sample.',
    '```sql\nselect 1 -- 2026-01-01\n```', '```mermaid\nflowchart LR\n A["2026-12-01"] --> B\n```', '[spec](specs/2026-12-01-login.md)']) assert.ok(!hist(l), l);
});

test('shape: long cells and long lines, also with CRLF; short tables pass', () => {
  assert.deepEqual(kinds(lintShape('docs/API.md', `| a | ${'word '.repeat(60)}|\r\n`, cfg)), ['long-cell']);
  assert.deepEqual(kinds(lintShape('docs/API.md', 'word '.repeat(140), cfg)), ['long-line']);
  assert.deepEqual(kinds(lintShape('CHANGELOG.md', '- ' + 'word '.repeat(140), cfg)), ['long-line']);
  assert.deepEqual(lintShape('docs/API.md', '| a | b |\n|---|---|\n| GET `/x` | lists x |\n', cfg), []);
});

test('shape: a date line carrying a history is reported; an owner note is not', () => {
  const at = (tail) => kinds(lintShape('docs/API.md', `> Last updated: 2026-11-28${tail}\n`, cfg));
  assert.deepEqual(at(' · latest: new route · before that: 2026-11-20 renamed the export'), ['stamp-notes']);
  assert.deepEqual(at(' · Owner: platform'), []);
});

test('shape: file length counts for current-state docs only', () => {
  const long = 'x\n'.repeat(501);
  assert.deepEqual(kinds(lintShape('docs/ARCHITECTURE.md', long, cfg)), ['long-file']);
  assert.deepEqual(lintShape('CHANGELOG.md', long, cfg), []);
});

test('shape: the length mark skips lookup docs and docs listed as fine; it asks to move and cut before splitting', () => {
  const long = 'x\n'.repeat(501);
  for (const f of ['docs/API.md', 'docs/API_ARCHITECTURE.md', 'docs/api/billing.md', 'docs/DATA_MODEL.md', 'docs/COMMANDS.md']) assert.deepEqual(lintShape(f, long, cfg), [], f);
  assert.deepEqual(kinds(lintShape('docs/API.md', long + 'word '.repeat(140), cfg)), ['long-line']); // the rest still counts
  const at = (shape) => kinds(lintShape('docs/RUNBOOK.md', long, { ...cfg, shape }));
  assert.deepEqual([at({}), at({ longOk: ['docs/RUNBOOK.md'] }), at({ maxLines: false })], [['long-file'], [], []]);
  const text = formatShape(lintShape('docs/RUNBOOK.md', long, cfg)[0]);
  assert.ok(text.indexOf('move') < text.indexOf('cut') && text.indexOf('cut') < text.indexOf('longOk') && text.indexOf('longOk') < text.indexOf('Split'));
});

test('shape: with the old text given, only the lines just written are judged', () => {
  const old = 'Old note 2026-01-01.\nKeep.';
  assert.deepEqual(lintShape('docs/API.md', old + '\nNew clean line.', cfg, { old }), []);
  assert.deepEqual(kinds(lintShape('docs/API.md', old + '\nAdded 2026-02-02.', cfg, { old })), ['history']);
});

test('shape: the gate only warns, limits are configurable, "shape": false turns it off', () => {
  const root = tmpRepo({ 'docs/API.md': 'Moved 2026-12-22.\n' + 'word '.repeat(140) + '\n' });
  const run = (extra) => runGate({ root, cfg: { ...cfg, ...extra }, files: ['docs/API.md'], now: '2026-11-28' });
  const r = run({});
  assert.equal(r.ok, true);
  assert.deepEqual(kinds(r.warnings), ['history', 'long-line']);
  assert.match(formatReport(r), /docs\/API\.md:1/);
  assert.deepEqual(kinds(run({ shape: { maxLine: 900 } }).warnings), ['history']);
  assert.deepEqual(kinds(run({ shape: { logs: ['docs/API.md'] } }).warnings), ['long-line']);
  assert.deepEqual(kinds(run({ shape: { ignore: ['docs/API.md'] } }).warnings), []);
  assert.deepEqual(run({ shape: false }).warnings, []);
});

test('rule level "warn" reminds without failing', () => {
  const root = tmpRepo({ 'CHANGELOG.md': 'x' });
  const soft = { ...cfg, rules: [{ ...cfg.rules[0], level: 'warn' }] };
  const r = runGate({ root, cfg: soft, files: ['api/users.ts', 'CHANGELOG.md'], now: '2026-11-28' });
  assert.equal(r.ok, true);
  assert.deepEqual(kinds(r.warnings), ['rule']);
  assert.match(formatReport(r), /check docs\/API\.md/i);
});

test('CLI --shape: lists findings for every tracked doc, needs no config, always exits 0', () => {
  const root = tmpRepo({ 'docs/API.md': 'Moved 2026-12-22.\n', 'docs/OK.md': '# Fine\n', 'node_modules/x/README.md': '2026-12-22' });
  execFileSync('git', ['init', '-q'], { cwd: root });
  fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules\n');
  const r = spawnSyncNode([GATE, '--root', root, '--shape']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /docs\/API\.md:1/);
  assert.doesNotMatch(r.stdout, /OK\.md|node_modules/);
});

test('shape: the kit\'s own templates pass', () => {
  const dir = fileURLToPath(new URL('../templates/', import.meta.url));
  for (const f of fs.readdirSync(dir, { recursive: true }).map(String).filter((x) => x.endsWith('.md'))) {
    assert.deepEqual(lintShape(f.split(path.sep).join('/'), fs.readFileSync(path.join(dir, f), 'utf8'), cfg), [], f);
  }
});
