// Asking from the map with any agent or model: --agent-cmd runs any agent CLI (prompt on stdin, answer on stdout),
// and --api-base talks to any OpenAI-compatible API, with serve.mjs running the read-only tools itself.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { REPO, shopApp, run, cleanup } from './helpers.mjs';

const FAKE = path.join(REPO, 'tests', 'fixtures', 'fake-cli');
let root;
const servers = [];
const NONE = () => ({ CODEMAP_CLAUDE: path.join(root, 'no-such-cli'), CODEMAP_CODEX: path.join(root, 'no-such-cli'), CODEMAP_GEMINI: path.join(root, 'no-such-cli'), CODEMAP_QWEN: path.join(root, 'no-such-cli'), CODEMAP_CURSOR: path.join(root, 'no-such-cli'), CODEMAP_ENGINE: '', CODEMAP_AGENT_CMD: '', CODEMAP_API_BASE: '' });

async function serve(args, env = {}) {
  const log = path.join(root, `fake-${servers.length}.log`);
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = spawn(process.execPath, [path.join(root, 'codemap', 'serve.mjs'), '--port', String(port), '--no-open', ...args], {
    cwd: root, env: { ...process.env, ...NONE(), FAKE_LOG: log, ...env }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  servers.push(server);
  const base = await new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error(`server didn't start: ${out}`)), 20000);
    server.stdout.on('data', (d) => { out += d; const m = /Code Map: (http:\/\/\S+)/.exec(out); if (m) { clearTimeout(timer); resolve(m[1]); } });
    server.on('exit', (code) => reject(new Error(`server exited (${code}): ${out}`)));
  });
  const html = await (await fetch(base + '/')).text();
  const page = JSON.parse(/window\.CODEMAP_SERVER=(\{.*?\});/.exec(html)[1]);
  return { base, token: page.token, page, calls: () => fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) };
}
async function ask(s, question, session) {
  const r = await fetch(s.base + '/api/ask', { method: 'POST', headers: { 'content-type': 'application/json', 'x-codemap-token': s.token }, body: JSON.stringify({ question, session }) });
  return (await r.text()).split('\n\n').filter(Boolean).map((b) => ({ event: /^event: (\w+)/.exec(b)[1], data: JSON.parse(/^data: (.*)$/m.exec(b)[1]) }));
}
const pick = (events, name) => events.filter((e) => e.event === name).map((e) => e.data);

before(() => { root = shopApp(); run('scan.mjs', root); run('build.mjs', root, '--no-claude-md', '--agent', 'claude'); });
after(async () => {
  await Promise.all(servers.filter((s) => s.exitCode === null).map((s) => new Promise((resolve) => { s.once('exit', resolve); s.kill(); })));
  cleanup(root);
});

test('--agent-cmd: any agent CLI answers, prompt on stdin, answer found in its text', async () => {
  const s = await serve(['--agent-cmd', `"${process.execPath}" "${path.join(FAKE, 'fake-agent.mjs')}" --quiet`]);
  assert.equal(s.page.engine, 'custom');
  assert.equal(s.page.agentName, 'fake-agent.mjs');
  const events = await ask(s, 'How do refunds work?');
  const [answer] = pick(events, 'answer');
  assert.equal(answer.title, 'Refunds');
  assert.deepEqual(answer.items.map((i) => i.id), ['f:shop-api/routes/orders.js']);
  const [call] = s.calls();
  assert.deepEqual(call.args, ['--quiet']);
  assert.match(call.input, /How do refunds work\?/);
  assert.match(call.input, /matches this JSON schema/);
  // a follow-up carries the conversation so far
  await ask(s, 'And who can ask for one?', answer.session);
  assert.match(s.calls()[1].input, /Earlier in this conversation:\nQ: How do refunds work\?/);
});

test('--api-base: any OpenAI-compatible model answers, using read-only tools this server runs', async () => {
  const seen = [];
  const fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const j = JSON.parse(body);
      seen.push({ url: req.url, auth: req.headers.authorization, body: j });
      const toolResults = j.messages.filter((m) => m.role === 'tool');
      const reply = (message) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message }] })); };
      if (!toolResults.length) return reply({ role: 'assistant', content: null, tool_calls: [
        { id: 't1', type: 'function', function: { name: 'query_map', arguments: JSON.stringify({ command: 'find', args: ['refund'] }) } },
        { id: 't2', type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ path: 'shop-api/routes/orders.js', start_line: 1, end_line: 5 }) } },
        { id: 't3', type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ path: '../outside.txt' }) } },
        { id: 't4', type: 'function', function: { name: 'read_file', arguments: JSON.stringify({ path: 'codemap/.cache/scan.json' }) } },
      ] });
      reply({ role: 'assistant', content: JSON.stringify({ title: 'Refunds', answer: 'See [[f:shop-api/routes/orders.js]].', items: [], steps: [], followups: [] }) });
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  try {
    const s = await serve(['--api-base', `http://127.0.0.1:${fake.address().port}/v1/`, '--model', 'test-model'], { CODEMAP_API_KEY: 'k-123' });
    assert.equal(s.page.engine, 'api');
    assert.equal(s.page.agentName, 'test-model (API)');
    const events = await ask(s, 'How do refunds work?');
    assert.equal(pick(events, 'answer')[0]?.title, 'Refunds', JSON.stringify(events));
    assert.ok(pick(events, 'progress').some((p) => /Reading shop-api\/routes\/orders\.js/.test(p.text)));
    assert.equal(seen[0].url, '/v1/chat/completions');
    assert.equal(seen[0].auth, 'Bearer k-123');
    assert.equal(seen[0].body.model, 'test-model');
    assert.deepEqual(seen[0].body.tools.map((t) => t.function.name), ['query_map', 'read_file', 'search_code', 'list_files']);
    const tools = Object.fromEntries(seen[1].body.messages.filter((m) => m.role === 'tool').map((m) => [m.tool_call_id, m.content]));
    assert.match(tools.t1, /refund/, 'the map lookup ran');
    assert.match(tools.t2, /^shop-api\/routes\/orders\.js lines 1-5/, 'the file was read');
    assert.match(tools.t3, /Not a readable file/, 'nothing outside the codebase');
    assert.match(tools.t4, /Not a readable file/, "nor the map's own generated files");
  } finally { fake.close(); }
});

test('the read-only tools never read files that usually hold secrets', async () => {
  fs.writeFileSync(path.join(root, '.env'), 'STRIPE_KEY=sk_live_x\n');
  const fake = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const j = JSON.parse(body);
      const tool = j.messages.find((m) => m.role === 'tool');
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: tool
        ? { role: 'assistant', content: JSON.stringify({ title: 'T', answer: tool.content, items: [] }) }
        : { role: 'assistant', content: null, tool_calls: [{ id: 'a', type: 'function', function: { name: 'read_file', arguments: '{"path":".env"}' } }] } }] }));
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  try {
    const s = await serve(['--api-base', `http://127.0.0.1:${fake.address().port}/v1`, '--model', 'm']);
    const [answer] = pick(await ask(s, 'show me the env'), 'answer');
    assert.match(answer.answer, /Not a readable file/);
    assert.doesNotMatch(answer.answer, /sk_live/);
  } finally { fake.close(); fs.rmSync(path.join(root, '.env')); }
});

for (const [kind, envKey, flagName, flagValue] of [['gemini', 'CODEMAP_GEMINI', '--approval-mode', 'plan'], ['qwen', 'CODEMAP_QWEN', '--approval-mode', 'plan'], ['cursor', 'CODEMAP_CURSOR', '--mode', 'ask']]) {
  test(`${kind}: answers in its read-only mode, with JSON output`, async () => {
    const s = await serve(['--engine', kind], { [envKey]: path.join(FAKE, 'fake-json-agent.mjs'), FAKE_KIND: kind });
    assert.equal(s.page.engine, kind);
    const [answer] = pick(await ask(s, 'How do refunds work?'), 'answer');
    assert.equal(answer?.title, 'Refunds');
    const [call] = s.calls();
    assert.equal(call.args[call.args.indexOf(flagName) + 1], flagValue, 'read-only');
    assert.match(kind === 'cursor' ? call.args[call.args.indexOf('-p') + 1] : call.input, /How do refunds work\?/);
  });
}
