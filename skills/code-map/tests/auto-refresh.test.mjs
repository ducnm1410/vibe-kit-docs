import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const SCRIPTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts');
const env = { ...process.env, CODEMAP_UNATTENDED: '', CODEMAP_AUTO: '' };
const run = (script, root, ...args) => execFileSync('node', [path.join(SCRIPTS, script), root, ...args], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] });
const gitc = (root, ...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...a], { cwd: root, encoding: 'utf8', env: { ...env, CODEMAP_HOOK_WAIT: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-auto-'));
  const w = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
  w('src/ui.js', "import { save } from './store.js';\nexport function onClick() { return save(1); }\n");
  w('src/store.js', "import { log } from './log.js';\nexport function save(x) { log(x); return x; }\n");
  w('src/log.js', 'export function log(x) { return x; }\n');
  w('src/other.js', 'export const other = 1;\n');
  execFileSync('git', ['init', '-q'], { cwd: root });
  gitc(root, 'add', '-A');
  gitc(root, 'commit', '-qm', 'init');
  run('scan.mjs', root);
  w('codemap/architecture.json', JSON.stringify({
    project: { name: 'T', summary: 'Test app.' },
    nodes: [{ id: 'app', label: 'App', kind: 'service', summary: 'The app.', paths: ['src'] }],
    flows: [
      { id: 'save', title: 'Save', steps: [{ node: 'src/ui.js', note: 'click' }, { node: 'src/store.js', note: 'save' }] },
      { id: 'other', title: 'Other', steps: [{ node: 'src/log.js', note: 'a' }, { node: 'src/other.js', note: 'b' }] },
    ],
  }));
  run('build.mjs', root, '--no-claude-md');
  return { root, w };
}

test('the post-commit hook refreshes the map after each commit and keeps what needs a model', () => {
  const { root, w } = project();
  const map = path.join(root, 'codemap');
  assert.equal(readJson(path.join(map, '.cache/skill.json')).dir, path.resolve(SCRIPTS, '..'), 'every build records where the skill is');
  assert.match(run('hook.mjs', 'install', root), /installed post-commit hook/);
  assert.match(run('hook.mjs', 'install', root), /already installed/);
  assert.match(run('hook.mjs', 'status', root), /installed/);

  w('src/store.js', "import { log } from './log.js';\nexport function save(x) { log(x * 2); return x * 2; }\n");
  gitc(root, 'commit', '-qam', 'double');
  const head1 = gitc(root, 'rev-parse', 'HEAD').trim();
  assert.equal(readJson(path.join(map, 'graph.json')).meta.repos[0].head, head1, 'the map follows the commit');
  let pending = readJson(path.join(map, '.cache/pending.json'));
  assert.equal(pending.runs, 1);
  assert.deepEqual(pending.flows.map((f) => f.id), ['save']);

  w('src/log.js', 'export function log(x) { console.log(x); return x; }\n');
  w('src/new.js', 'export const added = 1;\n');
  gitc(root, 'add', '-A');
  gitc(root, 'commit', '-qm', 'log');
  pending = readJson(path.join(map, '.cache/pending.json'));
  assert.equal(pending.runs, 2);
  assert.deepEqual(pending.flows.map((f) => f.id).sort(), ['other', 'save'], 'flows flagged by earlier runs are kept');
  assert.ok(pending.describe.files >= 1, 'the new file waits for a description');

  // the next ordinary refresh reports everything since the last one, then clears pending.json
  const out = JSON.parse(run('refresh.mjs', root, '--json'));
  assert.deepEqual(out.changes.backgroundRuns?.runs, 2);
  assert.deepEqual(out.next.find((n) => n.code === 'review_flows').flows.map((f) => f.id).sort(), ['other', 'save']);
  const changes = readJson(path.join(map, '.cache/changes.json'));
  assert.deepEqual(changes.files.edited.sort(), ['src/log.js', 'src/store.js']);
  assert.deepEqual(changes.files.new, ['src/new.js']);
  assert.ok(!fs.existsSync(path.join(map, '.cache/pending.json')));
  assert.ok(!fs.existsSync(path.join(map, '.cache/refresh.lock')), 'the lock is released');
});

test('turned off with git config codemap.auto false', () => {
  const { root, w } = project();
  run('hook.mjs', 'install', root);
  gitc(root, 'config', 'codemap.auto', 'false');
  w('src/other.js', 'export const other = 2;\n');
  gitc(root, 'commit', '-qam', 'x');
  assert.ok(!fs.existsSync(path.join(root, 'codemap/.cache/pending.json')));
  assert.match(run('hook.mjs', 'status', root), /turned off/);
});

test('an existing post-commit hook is kept, runs first, and comes back on uninstall', () => {
  const { root, w } = project();
  const hooks = path.join(root, '.git/hooks');
  fs.mkdirSync(hooks, { recursive: true });
  fs.writeFileSync(path.join(hooks, 'post-commit'), '#!/bin/sh\ntouch "$(git rev-parse --show-toplevel)/.mine-ran"\n', { mode: 0o755 });
  assert.match(run('hook.mjs', 'install', root), /kept as post-commit\.local/);
  w('src/other.js', 'export const other = 3;\n');
  gitc(root, 'commit', '-qam', 'y');
  assert.ok(fs.existsSync(path.join(root, '.mine-ran')), 'the earlier hook still runs');
  assert.ok(fs.existsSync(path.join(root, 'codemap/.cache/pending.json')), 'and so does the refresh');
  run('hook.mjs', 'uninstall', root);
  assert.match(fs.readFileSync(path.join(hooks, 'post-commit'), 'utf8'), /mine-ran/);
  assert.ok(!fs.existsSync(path.join(hooks, 'post-commit.local')));
});

test('a background run while another holds the lock asks it to run again instead', () => {
  const { root } = project();
  const cache = path.join(root, 'codemap/.cache');
  fs.writeFileSync(path.join(cache, 'refresh.lock'), JSON.stringify({ pid: process.pid, at: Date.now() }));
  assert.match(run('refresh.mjs', root, '--auto'), /already running/);
  assert.ok(fs.existsSync(path.join(cache, 'refresh.rerun')));
});

test('query.mjs status: any agent can see the map is behind, and that starts a background refresh', async () => {
  const { root, w } = project();
  w('src/other.js', 'export const other = 4;\n');
  gitc(root, 'commit', '-qam', 'z'); // no hook installed
  const st = JSON.parse(execFileSync('node', [path.join(root, 'codemap/query.mjs'), 'status'], { encoding: 'utf8', env }));
  assert.equal(st.behindCommits, 1);
  assert.equal(st.refreshing, true);
  assert.match(st.next, /background refresh/);
  const pending = path.join(root, 'codemap/.cache/pending.json');
  for (let i = 0; i < 100 && !fs.existsSync(pending); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(fs.existsSync(pending), 'the background refresh ran');
  for (let i = 0; i < 50 && fs.existsSync(path.join(root, 'codemap/.cache/refresh.lock')); i++) await new Promise((r) => setTimeout(r, 100));
  const again = JSON.parse(execFileSync('node', [path.join(root, 'codemap/query.mjs'), 'status'], { encoding: 'utf8', env }));
  assert.equal(again.behindCommits, 0);
  assert.match(again.next, /at the latest commit/);
});
