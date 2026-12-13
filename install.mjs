#!/usr/bin/env node
// Installs vibe-kit's skills for coding agents other than Claude Code (which installs it as a plugin):
// Codex, Gemini CLI, Antigravity, Cursor, GitHub Copilot, OpenCode, Windsurf/Devin, Qwen Code, Amp, Cline, Kiro.
//
// usage: node install.mjs [--hooks] [--project <dir>] [--copy] [--dry-run]
//        node install.mjs --uninstall [--project <dir>]
//
// Skills: each skill folder is linked (or copied with --copy) into the folders agents read skills from:
//   ~/.agents/skills           Codex, Gemini CLI, Cursor, Copilot CLI, OpenCode, Windsurf/Devin, Qwen Code, Amp, Cline
//   ~/.gemini/config/skills    Antigravity            (only if ~/.gemini exists)
//   ~/.copilot/skills          Copilot in VS Code      (only if ~/.copilot exists)
//   ~/.kiro/skills             Kiro                    (only if ~/.kiro exists)
// --project <dir> puts them in that project instead (.agents/skills, plus .kiro/skills when .kiro exists).
// Links follow this folder, so `git pull` here updates every agent; --copy is for machines without links.
//
// --hooks also registers hooks/agent-hook.mjs as a session-start hook (docs rules and code map notes, refreshing a
// map that fell behind) in each agent that has a home folder here: Codex, Gemini CLI, Qwen Code, Cursor, Copilot,
// Antigravity, Windsurf/Devin. Existing settings are kept; a file that isn't plain JSON is left alone and named.
// OpenCode and Amp take hooks only as plugins, Aider has none, Cline and Kiro use formats not confirmed yet.
// Every agent still gets the git hooks (docs gate, code map refresh after each commit): they belong to git.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const val = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const HOME = process.env.VIBEKIT_HOME || os.homedir();
const dry = has('--dry-run'), uninstall = has('--uninstall'), copy = has('--copy');
const project = val('--project') ? path.resolve(val('--project')) : null;
const log = [];
const say = (s) => log.push(s);
const home = (...p) => path.join(HOME, ...p);
const exists = (p) => fs.existsSync(p);

const skills = fs.readdirSync(path.join(KIT, 'skills')).filter((s) => exists(path.join(KIT, 'skills', s, 'SKILL.md')));

// ---------- skills ----------
const targets = project
  ? [{ dir: path.join(project, '.agents', 'skills'), who: 'every agent that reads .agents/skills' },
     ...(exists(path.join(project, '.kiro')) ? [{ dir: path.join(project, '.kiro', 'skills'), who: 'Kiro' }] : [])]
  : [{ dir: home('.agents', 'skills'), who: 'Codex, Gemini CLI, Cursor, Copilot CLI, OpenCode, Windsurf/Devin, Qwen Code, Amp, Cline' },
     ...(exists(home('.gemini')) ? [{ dir: home('.gemini', 'config', 'skills'), who: 'Antigravity' }] : []),
     ...(exists(home('.copilot')) ? [{ dir: home('.copilot', 'skills'), who: 'Copilot in VS Code' }] : []),
     ...(exists(home('.kiro')) ? [{ dir: home('.kiro', 'skills'), who: 'Kiro' }] : [])];

/** Ours: a link into this kit, or a copy marked by install.mjs. */
function ours(dest, skill) {
  try {
    if (fs.lstatSync(dest).isSymbolicLink()) return path.resolve(path.dirname(dest), fs.readlinkSync(dest)) === path.join(KIT, 'skills', skill);
    return exists(path.join(dest, '.vibe-kit'));
  } catch { return false; }
}
for (const t of targets) {
  for (const s of skills) {
    const dest = path.join(t.dir, s), src = path.join(KIT, 'skills', s);
    const present = (() => { try { fs.lstatSync(dest); return true; } catch { return false; } })();
    if (uninstall) {
      if (present && ours(dest, s)) { if (!dry) fs.rmSync(dest, { recursive: true, force: true }); say(`removed ${dest}`); }
      continue;
    }
    if (present && !ours(dest, s)) { say(`! skipped ${dest}: a different skill named "${s}" is already there`); continue; }
    if (dry) { say(`would ${copy ? 'copy' : 'link'} ${dest} → ${src}`); continue; }
    fs.mkdirSync(t.dir, { recursive: true });
    if (present) fs.rmSync(dest, { recursive: true, force: true });
    if (copy) { fs.cpSync(src, dest, { recursive: true }); fs.writeFileSync(path.join(dest, '.vibe-kit'), `copied from ${KIT}\n`); }
    else fs.symlinkSync(src, dest, process.platform === 'win32' ? 'junction' : 'dir');
  }
  if (!uninstall && !dry) say(`✓ ${skills.join(', ')} → ${t.dir}  (${t.who})`);
}

// ---------- session-start hooks ----------
const hookCmd = (agent) => `node "${path.join(KIT, 'hooks', 'agent-hook.mjs')}" ${agent}`;
const isOurs = (h) => JSON.stringify(h || '').includes('agent-hook.mjs');
const HOOKS = [
  { agent: 'codex', home: '.codex', file: ['.codex', 'hooks.json'], note: 'trust it once with /hooks in Codex',
    add: (c) => { c.hooks ??= {}; (c.hooks.SessionStart ??= []).push({ hooks: [{ type: 'command', command: hookCmd('codex') }] }); },
    drop: (c) => { if (c.hooks?.SessionStart) c.hooks.SessionStart = c.hooks.SessionStart.filter((h) => !isOurs(h)); } },
  { agent: 'gemini', home: '.gemini', file: ['.gemini', 'settings.json'],
    add: (c) => { c.hooks ??= {}; (c.hooks.SessionStart ??= []).push({ matcher: 'startup', hooks: [{ type: 'command', command: hookCmd('gemini') }] }); },
    drop: (c) => { if (c.hooks?.SessionStart) c.hooks.SessionStart = c.hooks.SessionStart.filter((h) => !isOurs(h)); } },
  { agent: 'qwen', home: '.qwen', file: ['.qwen', 'settings.json'],
    add: (c) => { c.hooks ??= {}; (c.hooks.SessionStart ??= []).push({ hooks: [{ type: 'command', command: hookCmd('qwen') }] }); },
    drop: (c) => { if (c.hooks?.SessionStart) c.hooks.SessionStart = c.hooks.SessionStart.filter((h) => !isOurs(h)); } },
  { agent: 'cursor', home: '.cursor', file: ['.cursor', 'hooks.json'],
    add: (c) => { c.version ??= 1; c.hooks ??= {}; (c.hooks.sessionStart ??= []).push({ command: hookCmd('cursor') }); },
    drop: (c) => { if (c.hooks?.sessionStart) c.hooks.sessionStart = c.hooks.sessionStart.filter((h) => !isOurs(h)); } },
  { agent: 'copilot', home: '.copilot', file: ['.copilot', 'hooks', 'vibe-kit.json'], own: true,
    add: (c) => { c.version = 1; c.hooks = { sessionStart: [{ type: 'command', bash: hookCmd('copilot'), powershell: hookCmd('copilot') }] }; } },
  { agent: 'antigravity', home: path.join('.gemini', 'config'), file: ['.gemini', 'config', 'hooks.json'],
    add: (c) => { c['vibe-kit'] = { SessionStart: [{ hooks: [{ type: 'command', command: hookCmd('antigravity'), timeout: 30 }] }] }; },
    drop: (c) => { delete c['vibe-kit']; } },
  { agent: 'devin', home: path.join('.config', 'devin'), file: ['.config', 'devin', 'config.json'],
    add: (c) => { c.hooks ??= {}; (c.hooks.SessionStart ??= []).push({ hooks: [{ type: 'command', command: hookCmd('devin') }] }); },
    drop: (c) => { if (c.hooks?.SessionStart) c.hooks.SessionStart = c.hooks.SessionStart.filter((h) => !isOurs(h)); } },
];
if (has('--hooks') || uninstall) {
  for (const h of HOOKS) {
    if (!exists(home(h.home))) continue;
    const f = home(...h.file);
    if (h.own) {
      if (uninstall) { if (exists(f)) { if (!dry) fs.rmSync(f); say(`removed hook ${f}`); } continue; }
      const c = {}; h.add(c);
      if (!dry) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); }
      say(`✓ session-start hook for ${h.agent}: ${f}`);
      continue;
    }
    let c = {};
    if (exists(f)) {
      try { c = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { say(`! ${h.agent}: ${f} isn't plain JSON (comments?), left alone; add a session-start hook running: ${hookCmd(h.agent)}`); continue; }
    } else if (uninstall) continue;
    const before = JSON.stringify(c);
    h.drop(c); // never twice
    if (!uninstall) h.add(c);
    if (JSON.stringify(c) === before) continue;
    if (!dry) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(c, null, 2) + '\n'); }
    say(uninstall ? `removed hook from ${f}` : `✓ session-start hook for ${h.agent}: ${f}${h.note ? ` (${h.note})` : ''}`);
  }
}

if (!uninstall) {
  say('');
  say('Claude Code: install the plugin instead (/plugin marketplace add ducnm1410/vibe-kit-docs, then /plugin install vibe-kit@vibe-kit).');
  if (!has('--hooks')) say('Add --hooks to also give these agents the session-start notes (docs rules, code map refresh).');
  say('Ask from the code map with any agent or model: see docs/code-map.md#ask-with-any-agent-or-model.');
}
console.log((dry ? '(dry run: nothing written)\n' : '') + log.join('\n'));
