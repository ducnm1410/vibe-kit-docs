// codemap/query.mjs: look things up in this folder's graph.json. Written by build.mjs; any agent (Claude Code,
// Codex, Gemini CLI, Cursor, Copilot, OpenCode…) or person can run it, and serve.mjs hands it to the agent
// answering questions from the map.
//
// usage: node codemap/query.mjs overview
//        node codemap/query.mjs find "<words>" [--kind module|file|endpoint|symbol] [--limit 15]
//        node codemap/query.mjs show <id>
//        node codemap/query.mjs path <fromId> <toId>
//        node codemap/query.mjs status   (is the map current? starts a background refresh when it's behind)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const G = JSON.parse(fs.readFileSync(path.join(here, 'graph.json'), 'utf8').replace(/^﻿/, ''));
const q = createGraphQuery(G);
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf('--' + name); if (i < 0) return undefined; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const kind = flag('kind'), limit = flag('limit');
const [cmd, ...rest] = argv;

/**
 * Whether the map is behind the code, and what background refreshes left for a model. When it's behind, starts
 * the skill's `refresh.mjs --auto` in the background (no model, no tokens), unless one is running or the repo
 * turned it off (git config codemap.auto false, or CODEMAP_AUTO=0).
 */
function status() {
  const root = path.dirname(here);
  const git = (cwd, a) => { try { return execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  const out = { builtAt: G.meta?.generatedAt || null, blueprint: !!G.meta?.blueprint, behindCommits: 0, refreshing: false, autoRefresh: true, pending: null, next: '' };
  if (out.blueprint) { out.next = 'A blueprint: drawn from codemap/plan.json, not from code.'; return out; }
  for (const r of G.meta?.repos || []) {
    const repo = path.join(root, r.path);
    const head = r.head && git(repo, ['rev-parse', 'HEAD']);
    if (head && head !== r.head) out.behindCommits += Number(git(repo, ['rev-list', '--count', `${r.head}..${head}`])) || 1;
  }
  out.autoRefresh = process.env.CODEMAP_AUTO !== '0' && git(root, ['config', '--get', 'codemap.auto']) !== 'false';
  const lock = path.join(here, '.cache', 'refresh.lock');
  out.refreshing = fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < 15 * 60 * 1000;
  if (out.behindCommits && out.autoRefresh && !out.refreshing) {
    let dir = null;
    try { dir = JSON.parse(fs.readFileSync(path.join(here, '.cache', 'skill.json'), 'utf8')).dir; } catch {}
    const refresh = dir && path.join(dir, 'scripts', 'refresh.mjs');
    if (refresh && fs.existsSync(refresh) && fs.readFileSync(refresh, 'utf8').includes('--auto')) {
      const child = spawn(process.execPath, [refresh, root, '--auto'], { cwd: root, detached: true, stdio: 'ignore' });
      child.on('error', () => {}); // a sandbox that forbids starting programs: the map just stays as it is
      child.unref();
      out.refreshing = true;
    }
  }
  try {
    const p = JSON.parse(fs.readFileSync(path.join(here, '.cache', 'pending.json'), 'utf8'));
    const d = p.describe || {};
    out.pending = { describe: (d.files || 0) + (d.routes || 0) + (d.review || 0), flows: (p.flows || []).length, unassigned: p.unassigned || 0, buildFailed: p.buildOk === false };
  } catch {}
  const left = out.pending && (out.pending.describe || out.pending.flows || out.pending.unassigned || out.pending.buildFailed);
  out.next = [
    out.behindCommits ? `${out.behindCommits} commit(s) newer than the map; ${out.refreshing ? 'a background refresh is updating it (structure only, no tokens)' : out.autoRefresh ? 'run the code-map skill to update it' : 'automatic refresh is off here'}.` : 'The map is at the latest commit.',
    left ? `Left for a model: ${out.pending.describe} file(s)/route(s) to describe or re-check, ${out.pending.flows} flow(s) to re-read. Updating the code map with the code-map skill finishes them.` : '',
    'Uncommitted edits are not on the map yet: confirm in the code before changing anything.',
  ].filter(Boolean).join(' ');
  return out;
}

try {
  let out;
  if (cmd === 'overview') out = q.overview();
  else if (cmd === 'find') out = q.find(rest.join(' '), kind, limit);
  else if (cmd === 'show') out = q.show(rest[0]);
  else if (cmd === 'path') out = q.path(rest[0], rest[1]);
  else if (cmd === 'status') out = status();
  else { console.log('commands: overview | find "<words>" [--kind module|file|endpoint|symbol] | show <id> | path <fromId> <toId> | status'); process.exit(cmd ? 1 : 0); }
  console.log(JSON.stringify(out, null, 1));
} catch (e) {
  console.log(JSON.stringify({ error: e.message }));
  process.exit(1);
}
