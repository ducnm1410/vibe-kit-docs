import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const install = (home, ...args) => execFileSync('node', [path.join(ROOT, 'install.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, VIBEKIT_HOME: home } });
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const SKILLS = fs.readdirSync(path.join(ROOT, 'skills')).filter((s) => fs.existsSync(path.join(ROOT, 'skills', s, 'SKILL.md')));

test('install.mjs links every skill where other agents read skills, and keeps what was there', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-home-'));
  fs.mkdirSync(path.join(home, '.kiro'));
  fs.mkdirSync(path.join(home, '.agents/skills/docs'), { recursive: true });
  fs.writeFileSync(path.join(home, '.agents/skills/docs/SKILL.md'), 'someone else');
  const out = install(home);
  assert.match(out, /a different skill named "docs" is already there/);
  assert.equal(fs.readFileSync(path.join(home, '.agents/skills/docs/SKILL.md'), 'utf8'), 'someone else');
  for (const s of SKILLS.filter((x) => x !== 'docs')) assert.equal(fs.realpathSync(path.join(home, '.agents/skills', s)), fs.realpathSync(path.join(ROOT, 'skills', s)));
  for (const s of SKILLS) assert.ok(fs.existsSync(path.join(home, '.kiro/skills', s, 'SKILL.md')), `kiro ${s}`);
  assert.ok(!fs.existsSync(path.join(home, '.gemini')), 'no folders for agents that are not here');
  install(home, '--uninstall');
  assert.deepEqual(fs.readdirSync(path.join(home, '.agents/skills')), ['docs']);
});

test('--copy and --project put copies in a project', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-home-'));
  const proj = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-proj-'));
  install(home, '--project', proj, '--copy');
  const dest = path.join(proj, '.agents/skills/code-map');
  assert.ok(!fs.lstatSync(dest).isSymbolicLink());
  assert.ok(fs.existsSync(path.join(dest, 'SKILL.md')));
  install(home, '--project', proj, '--uninstall');
  assert.ok(!fs.existsSync(dest));
});

test('--hooks adds a session-start hook to each agent here, once, keeping its other settings', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-home-'));
  for (const d of ['.codex', '.gemini', '.cursor', '.copilot', '.qwen']) fs.mkdirSync(path.join(home, d));
  fs.writeFileSync(path.join(home, '.gemini/settings.json'), JSON.stringify({ theme: 'dark', hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } }));
  fs.writeFileSync(path.join(home, '.qwen/settings.json'), '{ // comments\n}');
  install(home, '--hooks');
  const out = install(home, '--hooks');
  const g = readJson(path.join(home, '.gemini/settings.json'));
  assert.equal(g.theme, 'dark');
  assert.equal(g.hooks.SessionStart.length, 2, 'theirs, and ours once');
  assert.match(g.hooks.SessionStart[1].hooks[0].command, /agent-hook\.mjs" gemini$/);
  assert.match(readJson(path.join(home, '.codex/hooks.json')).hooks.SessionStart[0].hooks[0].command, /agent-hook\.mjs" codex$/);
  assert.match(readJson(path.join(home, '.cursor/hooks.json')).hooks.sessionStart[0].command, /agent-hook\.mjs" cursor$/);
  assert.match(readJson(path.join(home, '.copilot/hooks/vibe-kit.json')).hooks.sessionStart[0].bash, /agent-hook\.mjs" copilot$/);
  assert.match(out, /qwen: .* isn't plain JSON/);
  assert.equal(fs.readFileSync(path.join(home, '.qwen/settings.json'), 'utf8'), '{ // comments\n}');
  install(home, '--uninstall');
  assert.deepEqual(readJson(path.join(home, '.gemini/settings.json')).hooks.SessionStart.map((h) => h.hooks[0].command), ['echo mine']);
  assert.ok(!fs.existsSync(path.join(home, '.copilot/hooks/vibe-kit.json')));
});

test('agent-hook.mjs prints the notes in each agent’s format, and nothing where there is nothing to say', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-'));
  execFileSync('git', ['init', '-q'], { cwd: d });
  const hook = (agent, input) => spawnSync('node', [path.join(ROOT, 'hooks/agent-hook.mjs'), agent], { input: JSON.stringify(input), encoding: 'utf8' });
  assert.equal(hook('gemini', { cwd: d }).stdout, '');
  fs.writeFileSync(path.join(d, '.docs-kit.json'), JSON.stringify({ rules: [{ id: 'api', code: ['api/**'], docs: ['docs/API.md'] }], always: [] }));
  const g = JSON.parse(hook('gemini', { cwd: d }).stdout);
  assert.equal(g.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(g.hookSpecificOutput.additionalContext, /api: changing api\/\*\* ⇒ update docs\/API\.md/);
  assert.doesNotMatch(g.hookSpecificOutput.additionalContext, /\/vibe-kit:/, 'no Claude Code slash commands');
  assert.match(JSON.parse(hook('copilot', { cwd: d }).stdout).additionalContext, /docs\/API\.md/);
  assert.match(JSON.parse(hook('cursor', { workspace_roots: [d] }).stdout).additional_context, /docs\/API\.md/);
  assert.match(JSON.parse(hook('antigravity', { cwd: d }).stdout).injectSteps[0].systemMessage.systemMessage, /docs\/API\.md/);
});
