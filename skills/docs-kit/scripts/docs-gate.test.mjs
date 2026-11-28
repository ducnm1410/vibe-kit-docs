import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { globToRegExp, matchAny, runGate, loadConfig, formatReport } from './docs-gate.mjs';

const GATE = new URL('./docs-gate.mjs', import.meta.url).pathname;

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
