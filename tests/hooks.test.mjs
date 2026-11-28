import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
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
