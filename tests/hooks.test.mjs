import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = { ...process.env, CLAUDE_PLUGIN_ROOT: ROOT };
delete env.DOCS_SKIP;
const hook = (name, input) => spawnSync('node', [path.join(ROOT, 'hooks', name)], { input: JSON.stringify(input), env, encoding: 'utf8' });

function repo(cfg) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-'));
  execFileSync('git', ['init', '-q'], { cwd: d });
  fs.mkdirSync(path.join(d, 'api'));
  fs.mkdirSync(path.join(d, 'docs'));
  if (cfg) fs.writeFileSync(path.join(d, '.docs-kit.json'), JSON.stringify(cfg));
  return d;
}
const CFG = { rules: [{ id: 'api', code: ['api/**'], docs: ['docs/API.md'] }], always: ['CHANGELOG.md'] };
const sid = () => 'test-' + Math.random().toString(36).slice(2);

test('hooks.json is valid and points at real files', () => {
  const h = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks/hooks.json'), 'utf8'));
  for (const ev of ['SessionStart', 'PostToolUse', 'Stop']) {
    assert.ok(h.hooks[ev], ev);
    for (const g of h.hooks[ev]) for (const x of g.hooks) {
      const f = x.command.match(/hooks\/([\w-]+\.mjs)/)[1];
      assert.ok(fs.existsSync(path.join(ROOT, 'hooks', f)), f);
    }
  }
});

test('repo without config ⇒ every hook stays silent', () => {
  const d = repo(null);
  for (const n of ['session-start.mjs', 'stop-gate.mjs']) {
    const r = hook(n, { session_id: sid(), cwd: d });
    assert.equal(r.status, 0);
    assert.equal(r.stdout, '');
  }
});

test('Stop: blocks once, then only warns, passes once docs are updated', () => {
  const d = repo(CFG);
  const s = sid();
  fs.writeFileSync(path.join(d, 'api/a.ts'), 'x');
  hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, 'api/a.ts') } });
  const r1 = hook('stop-gate.mjs', { session_id: s, cwd: d, stop_hook_active: false });
  assert.equal(JSON.parse(r1.stdout).decision, 'block');
  assert.match(JSON.parse(r1.stdout).reason, /docs\/API\.md/);
  const r2 = hook('stop-gate.mjs', { session_id: s, cwd: d, stop_hook_active: true });
  assert.equal(r2.stdout, '');
  assert.match(r2.stderr, /docs-gate/);
  for (const f of ['docs/API.md', 'CHANGELOG.md']) {
    fs.writeFileSync(path.join(d, f), 'x');
    hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, f) } });
  }
  assert.equal(hook('stop-gate.mjs', { session_id: s, cwd: d }).stdout, '');
});

test('Stop: docs a script rewrote since the session began count; a doc already dirty and left alone does not', () => {
  const d = repo(CFG);
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d });
  fs.writeFileSync(path.join(d, 'docs/API.md'), 'v1');
  fs.writeFileSync(path.join(d, 'CHANGELOG.md'), 'v1');
  g('add', '-A'); g('commit', '-qm', 'init');
  fs.writeFileSync(path.join(d, 'CHANGELOG.md'), 'dirty before the session');
  const s = sid();
  hook('session-start.mjs', { session_id: s, cwd: d });
  fs.writeFileSync(path.join(d, 'api/a.ts'), 'x');
  hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, 'api/a.ts') } });
  // a script (no Edit/Write) updates API.md and commits it; CHANGELOG stays as it was at session start
  fs.writeFileSync(path.join(d, 'docs/API.md'), 'v2');
  g('add', 'docs/API.md'); g('commit', '-qm', 'docs by script');
  const r1 = JSON.parse(hook('stop-gate.mjs', { session_id: s, cwd: d }).stdout);
  assert.equal(r1.decision, 'block');
  assert.doesNotMatch(r1.reason, /docs\/API\.md/);
  assert.match(r1.reason, /CHANGELOG\.md/);
  fs.writeFileSync(path.join(d, 'CHANGELOG.md'), 'updated by a script');
  assert.equal(hook('stop-gate.mjs', { session_id: s, cwd: d }).stdout, '');
});

test('Stop: a doc pulled in from others (old date line) never blocks; only docs the session wrote are stamp-checked', () => {
  const stamp = { pattern: 'Last updated: (\\d{4}-\\d{2}-\\d{2})' };
  const d = repo({ ...CFG, stamp });
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d });
  fs.writeFileSync(path.join(d, 'README.md'), 'r');
  g('add', '-A'); g('commit', '-qm', 'init');
  const s = sid();
  hook('session-start.mjs', { session_id: s, cwd: d });
  // what a `git pull` looks like: someone else's doc, dated in the past
  fs.writeFileSync(path.join(d, 'docs/OTHER.md'), 'Last updated: 2020-01-01');
  g('add', '-A'); g('commit', '-qm', 'pulled');
  for (const f of ['api/a.ts', 'docs/API.md', 'CHANGELOG.md']) {
    fs.writeFileSync(path.join(d, f), 'x');
    hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, f) } });
  }
  assert.equal(hook('stop-gate.mjs', { session_id: s, cwd: d }).stdout, '');
});

test('Stop: "hooks.stop": "off" / "warn"', () => {
  for (const mode of ['off', 'warn']) {
    const d = repo({ ...CFG, hooks: { stop: mode } });
    const s = sid();
    fs.writeFileSync(path.join(d, 'api/a.ts'), 'x');
    hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, 'api/a.ts') } });
    const r = hook('stop-gate.mjs', { session_id: s, cwd: d });
    assert.equal(r.stdout, '', mode);
    assert.equal(r.status, 0);
  }
});

test('invalid config ⇒ warns, never blocks', () => {
  const d = repo(null);
  fs.writeFileSync(path.join(d, '.docs-kit.json'), '{bad');
  const r = hook('stop-gate.mjs', { session_id: sid(), cwd: d });
  assert.equal(r.status, 0);
  assert.match(r.stderr, /invalid/);
});

test('SessionStart: summarises the rules', () => {
  const d = repo({ ...CFG, handoff: 'CLAUDE.md' });
  const r = hook('session-start.mjs', { session_id: sid(), cwd: d });
  assert.match(r.stdout, /api: changing api\/\*\* ⇒ update docs\/API\.md/);
  assert.match(r.stdout, /CLAUDE\.md/);
});

test('SessionStart: a code map behind HEAD is refreshed in the background; work left for a model is passed on', () => {
  const d = repo(null);
  const g = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: d, encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(d, 'api/a.js'), 'export const a = 1;\n');
  g('add', '-A'); g('commit', '-qm', 'one');
  const first = g('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(d, 'api/b.js'), 'export const b = 1;\n');
  g('add', '-A'); g('commit', '-qm', 'two');
  fs.mkdirSync(path.join(d, 'codemap/.cache'), { recursive: true });
  // a map built at the first commit; an architecture.json too small to build, so the background run changes nothing
  fs.writeFileSync(path.join(d, 'codemap/graph.json'), JSON.stringify({ meta: { repos: [{ path: '.', head: first }] } }));
  fs.writeFileSync(path.join(d, 'codemap/.cache/pending.json'), JSON.stringify({ flows: [{ id: 'x' }], describe: { files: 2, routes: 1, review: 0 } }));
  const r = hook('session-start.mjs', { session_id: sid(), cwd: d });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /codemap\/query\.mjs/);
  assert.match(r.stdout, /1 commit\(s\) newer than the map; refreshing it in the background/);
  assert.match(r.stdout, /3 file\(s\)\/route\(s\) to describe or re-check, 1 guided flow\(s\) to re-read/);
  g('config', 'codemap.auto', 'false');
  assert.match(hook('session-start.mjs', { session_id: sid(), cwd: d }).stdout, /automatic refresh is off/);
});

test('PostToolUse: an edit that puts history into a current-state doc gets a note, never a block', () => {
  const d = repo(CFG);
  const f = path.join(d, 'docs/API.md');
  const run = (tool_input, file = f) => hook('track-edit.mjs', { session_id: sid(), cwd: d, tool_input: { file_path: file, ...tool_input } });
  const r = run({ old_string: 'There are 40 routes.', new_string: 'There are 41 routes (14.03: 40 → 41).' });
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout);
  assert.equal(out.decision, undefined);
  assert.equal(out.hookSpecificOutput.hookEventName, 'PostToolUse');
  assert.match(out.hookSpecificOutput.additionalContext, /docs\/API\.md/);
  assert.equal(run({ old_string: 'There are 40 routes.', new_string: 'There are 41 routes.' }).stdout, '');
  assert.equal(run({ old_string: 'Old note 2026-01-01.', new_string: 'Old note 2026-01-01.\nNew line.' }).stdout, '', 'text already there is not blamed on this edit');
  assert.notEqual(run({ content: 'Moved 2026-12-22.' }).stdout, '', 'Write');
  assert.notEqual(run({ edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: 'Moved 2026-12-22.' }] }).stdout, '', 'MultiEdit');
  assert.equal(run({ new_string: 'const d = "2026-12-22";' }, path.join(d, 'api/a.ts')).stdout, '', 'code');
});

test('PostToolUse: silent without .docs-kit.json', () => {
  const d = repo(null);
  assert.equal(hook('track-edit.mjs', { session_id: sid(), cwd: d, tool_input: { file_path: path.join(d, 'docs/API.md'), content: 'Moved 2026-12-22.' } }).stdout, '');
});

test('Stop: the reason lists forgotten docs, not how long existing docs are', () => {
  const d = repo(CFG);
  const s = sid();
  fs.writeFileSync(path.join(d, 'api/a.ts'), 'x');
  fs.writeFileSync(path.join(d, 'docs/API.md'), 'Moved 2026-12-22.\n');
  for (const f of ['api/a.ts', 'docs/API.md']) hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, f) } });
  const reason = JSON.parse(hook('stop-gate.mjs', { session_id: s, cwd: d }).stdout).reason;
  assert.match(reason, /CHANGELOG\.md/);
  assert.doesNotMatch(reason, /docs\/API\.md:1/);
  assert.match(reason, /replace/i);
});

test('the date line is mentioned only where the repo uses one', () => {
  const texts = (cfg) => {
    const d = repo(cfg);
    const s = sid();
    fs.writeFileSync(path.join(d, 'api/a.ts'), 'x');
    hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, 'api/a.ts') } });
    return [JSON.parse(hook('stop-gate.mjs', { session_id: s, cwd: d }).stdout).reason, hook('session-start.mjs', { session_id: s, cwd: d }).stdout];
  };
  const [stop, start] = texts(CFG);
  assert.match(stop, /do not add one/);
  assert.doesNotMatch(stop, /change only its "last updated"/);
  assert.doesNotMatch(start, /date line/);
  const [stop2, start2] = texts({ ...CFG, stamp: { pattern: 'Last updated: (\\d{4}-\\d{2}-\\d{2})' } });
  assert.match(stop2, /change only its "last updated"/);
  assert.match(start2, /date line/);
});
