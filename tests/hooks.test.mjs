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

// ---------- flow docs ----------
const FLOW_CFG = {
  code: ['api/**'], always: ['CHANGELOG.md'], flows: { entry: ['api/routes/**'] },
  rules: [{ id: 'flow-topics', code: ['api/topics/**'], docs: ['docs/flows/topics.md'], level: 'warn' }],
};
function flowRepo(cfg = FLOW_CFG) {
  const d = repo(cfg);
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: d });
  const put = (f, text = 'x') => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), text); };
  for (const f of ['api/topics/sort.ts', 'api/routes/old.ts', 'docs/flows/topics.md', 'docs/flows/README.md', 'docs/flows/_TEMPLATE.md', 'CHANGELOG.md']) put(f);
  const past = new Date(Date.now() - 60_000); // written before the session, as in real life
  for (const f of ['api/topics/sort.ts', 'api/routes/old.ts', 'docs/flows/topics.md', 'CHANGELOG.md']) fs.utimesSync(path.join(d, f), past, past);
  g('add', '-A'); g('commit', '-qm', 'init');
  const s = sid();
  const start = hook('session-start.mjs', { session_id: s, cwd: d }).stdout;
  const edit = (f, text = Math.random().toString()) => { put(f, text); return hook('track-edit.mjs', { session_id: s, cwd: d, tool_input: { file_path: path.join(d, f), content: text } }).stdout; };
  const stop = (extra = {}) => { const r = hook('stop-gate.mjs', { session_id: s, cwd: d, ...extra }); assert.equal(r.status, 0, r.stderr); return r.stdout ? JSON.parse(r.stdout).reason : ''; };
  return { d, start, edit, stop, put };
}

test('flows, Stop: asks about the flow whose code changed, though every other doc was updated; once per turn', () => {
  const r = flowRepo();
  r.edit('api/topics/sort.ts'); r.edit('CHANGELOG.md');
  const reason = r.stop();
  assert.match(reason, /docs\/flows\/topics\.md describes code you changed \(api\/topics\/sort\.ts\)/);
  assert.doesNotMatch(reason, /did not follow/);
  assert.equal(r.stop({ stop_hook_active: true }), '');
  assert.equal(r.stop(), '', 'a later turn without edits is not asked again');
  r.edit('api/topics/sort.ts');
  assert.match(r.stop(), /topics\.md/, 'a later turn that edits it again is');
  r.edit('api/topics/sort.ts'); r.edit('docs/flows/topics.md');
  assert.equal(r.stop(), '', 'flow doc updated');
});

test('flows, Stop: joins the gate\'s own list, and a script writing the flow doc counts', () => {
  const r = flowRepo();
  r.edit('api/topics/sort.ts');
  const reason = r.stop();
  assert.match(reason, /update CHANGELOG\.md/);
  assert.match(reason, /flows\/topics\.md describes/);
  const b = flowRepo();
  b.edit('api/topics/sort.ts'); b.edit('CHANGELOG.md'); b.put('docs/flows/topics.md', 'by a script');
  assert.equal(b.stop(), '');
});

test('flows, Stop: a blocking flow rule is listed by the gate only', () => {
  const r = flowRepo({ ...FLOW_CFG, rules: [{ ...FLOW_CFG.rules[0], level: undefined }] });
  r.edit('api/topics/sort.ts'); r.edit('CHANGELOG.md');
  const reason = r.stop();
  assert.match(reason, /update one of: docs\/flows\/topics\.md/);
  assert.doesNotMatch(reason, /describes code you changed/);
});

test('flows, Stop: a new entry point without a flow is asked about once; an existing one or a written flow is not', () => {
  const r = flowRepo();
  r.edit('CHANGELOG.md'); r.edit('api/routes/old.ts');
  assert.equal(r.stop(), '', 'existing file');
  r.edit('api/routes/export.ts');
  assert.match(r.stop(), /no flow doc: api\/routes\/export\.ts/);
  r.edit('api/routes/export.ts');
  assert.equal(r.stop(), '', 'asked before');
  r.edit('api/routes/import.ts'); r.edit('docs/flows/import.md');
  assert.equal(r.stop(), '', 'flow written in the same turn');
});

test('flows, PostToolUse: writing a flow doc asks for a recap, once per turn; not for the index or template', () => {
  const r = flowRepo();
  assert.match(JSON.parse(r.edit('docs/flows/topics.md')).hookSpecificOutput.additionalContext, /tell the user how the flow works now/);
  assert.equal(r.edit('docs/flows/topics.md'), '');
  assert.equal(r.edit('docs/flows/README.md'), '');
  assert.equal(r.edit('docs/flows/_TEMPLATE.md'), '');
  r.stop();
  assert.notEqual(r.edit('docs/flows/topics.md'), '', 'next turn');
});

test('flows, SessionStart: one line names the flows; without `flows` nothing changes', () => {
  const on = flowRepo().start;
  assert.match(on, /docs\/flows\/<name>\.md \(topics\)/);
  assert.doesNotMatch(on, /flow-topics/);
  const r = flowRepo({ ...FLOW_CFG, flows: undefined });
  assert.match(r.start, /flow-topics: changing/);
  assert.doesNotMatch(r.start, /how a feature works/);
  assert.equal(r.edit('docs/flows/topics.md'), '');
  const off = flowRepo({ ...FLOW_CFG, flows: undefined });
  off.edit('api/topics/sort.ts'); off.edit('api/routes/new.ts'); off.edit('CHANGELOG.md');
  assert.equal(off.stop(), '');
});

test('flows, Stop: code edited after a block is asked about in the next turn', () => {
  const r = flowRepo();
  r.edit('api/routes/a.ts');
  assert.match(r.stop(), /CHANGELOG/);
  r.edit('CHANGELOG.md'); r.edit('api/topics/sort.ts'); r.edit('api/routes/b.ts');
  assert.equal(r.stop({ stop_hook_active: true }), '');
  const next = r.stop();
  assert.match(next, /topics\.md describes/);
  assert.match(next, /no flow doc: api\/routes\/b\.ts/);
  r.edit('docs/flows/topics.md');
  assert.equal(r.stop({ stop_hook_active: true }), '');
  r.edit('api/topics/sort.ts');
  assert.match(r.stop(), /topics\.md describes/, 'the doc edit counted for its own turn only');
});

test('flows, Stop: a flow doc written by a script counts for that turn, not the whole session', () => {
  const r = flowRepo();
  r.edit('CHANGELOG.md'); r.edit('api/topics/sort.ts'); r.put('docs/flows/topics.md', 'script 1');
  assert.equal(r.stop(), '');
  r.edit('api/topics/sort.ts');
  assert.match(r.stop(), /topics\.md describes/);
  r.edit('api/topics/sort.ts'); r.put('docs/flows/topics.md', 'script 2');
  assert.equal(r.stop(), '');
});

test('shell commands: files they write are judged like edits; reading, old changes and long unrelated commands are not', () => {
  const r = flowRepo({ ...FLOW_CFG, rules: [...FLOW_CFG.rules, { id: 'api', code: ['api/routes/**'], docs: ['docs/API.md'] }] });
  const s = sid();
  const bash = (command, duration_ms = 50) => hook('track-edit.mjs', { session_id: s, cwd: r.d, tool_name: 'Bash', tool_input: { command }, duration_ms }).stdout;
  const stop = () => { const o = hook('stop-gate.mjs', { session_id: s, cwd: r.d }).stdout; return o ? JSON.parse(o).reason : ''; };
  const old = new Date(Date.now() - 60_000);
  r.put('api/routes/old.ts', 'someone else, a minute ago');
  fs.utimesSync(path.join(r.d, 'api/routes/old.ts'), old, old);
  bash('cat api/routes/old.ts');
  assert.equal(stop(), '', 'only read');
  r.put('api/routes/old.ts', 'parallel session');
  bash('npm test', 30_000);
  assert.equal(stop(), '', 'long command that does not name it');
  bash("sed -i '' s/a/b/ api/routes/old.ts", 30_000);
  assert.match(stop(), /docs\/API\.md/);
});

test('shell commands: a file committed by the same command counts, and a flow doc written this way asks for a recap', () => {
  const r = flowRepo();
  const s = sid();
  r.put('api/topics/sort.ts', 'changed'); r.put('CHANGELOG.md', 'changed');
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'x'], { cwd: r.d });
  hook('track-edit.mjs', { session_id: s, cwd: r.d, tool_name: 'Bash', tool_input: { command: 'sed … && git commit -qam x' }, duration_ms: 50 });
  assert.match(JSON.parse(hook('stop-gate.mjs', { session_id: s, cwd: r.d }).stdout).reason, /topics\.md describes/);
  r.put('docs/flows/topics.md', 'by a heredoc');
  assert.match(hook('track-edit.mjs', { session_id: s, cwd: r.d, tool_name: 'Bash', tool_input: { command: 'cat > docs/flows/topics.md' }, duration_ms: 50 }).stdout, /tell the user how the flow works now/);
});

test('flows.stop: "block" asks even where the gate itself only warns', () => {
  const r = flowRepo({ ...FLOW_CFG, hooks: { stop: 'warn' }, flows: { ...FLOW_CFG.flows, stop: 'block' } });
  r.edit('api/topics/sort.ts');
  const reason = r.stop();
  assert.match(reason, /topics\.md describes/);
  assert.doesNotMatch(reason, /CHANGELOG/);
  const w = flowRepo({ ...FLOW_CFG, hooks: { stop: 'warn' } });
  w.edit('api/topics/sort.ts');
  assert.equal(w.stop(), '');
});

test('flows.page: writing a flow doc or the index rebuilds the HTML page and says where it is; nothing without the field', () => {
  const cfg = { ...FLOW_CFG, flows: { ...FLOW_CFG.flows, page: 'docs/flows/index.html' } };
  const { d, start, edit } = flowRepo(cfg);
  const page = path.join(d, 'docs/flows/index.html');
  assert.match(start, /docs\/flows\/index\.html/);
  edit('api/topics/sort.ts');
  assert.ok(!fs.existsSync(page));
  assert.match(edit('docs/flows/topics.md', '# Topics\n\nYou add one.\n'), /recap|now, in the language[\s\S]*index\.html/);
  assert.match(fs.readFileSync(page, 'utf8'), /<h1>Topics<\/h1>/);
  edit('docs/flows/README.md', '# All of it\n');
  assert.match(fs.readFileSync(page, 'utf8'), /<title>All of it<\/title>/);
  assert.match(edit('docs/flows/topics.md', '# Topics\n\n```mermaid\nflowchart TD\n  A["x --> B\n```\n'), /shown as text/);

  const other = flowRepo();
  other.edit('docs/flows/topics.md', '# Topics\n');
  assert.ok(!fs.existsSync(path.join(other.d, 'docs/flows/index.html')));
});
