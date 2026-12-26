// What every agent's session-start hook adds to the model's context, as lines of text: the docs rules of a repo
// with .docs-kit.json, and the code map (pointer, background refresh when it's behind, work left for a model).
// session-start.mjs prints it for Claude Code; agent-hook.mjs wraps it in each other agent's hook format.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { repoRoot, gateModule, pluginPath } from './lib.mjs';
import { flowSettings, isFlowRule, listFlows } from './flows.mjs';

/** agent: 'claude' names the plugin's slash commands; any other agent gets the skills' names. */
export async function sessionContext(cwd, { agent = 'claude' } = {}) {
  const root = repoRoot(cwd);
  const out = [];
  const cmd = (skill, mode = '') => (agent === 'claude' ? `/vibe-kit:${skill}${mode ? ' ' + mode : ''}` : `the ${skill} skill${mode ? ` (${mode})` : ''}`);
  if (root && fs.existsSync(path.join(root, '.docs-kit.json'))) {
    const { loadConfig, runGate, changedFiles } = await import(gateModule());
    let cfg = null;
    try { cfg = loadConfig(root); } catch (e) {
      process.stderr.write(`[vibe-kit] .docs-kit.json is invalid — skipping the docs gate: ${e.message}\n`);
    }
    if (cfg) {
      out.push('[vibe-kit] This repo keeps docs in step with code (.docs-kit.json):');
      const flows = flowSettings(cfg);
      const rules = cfg.rules.filter((r) => !isFlowRule(flows, r)); // flows get their own line below
      for (const r of rules.slice(0, 12)) out.push(`- ${r.id}: changing ${r.code.join(', ')} ⇒ ${r.level === 'warn' ? 'check' : 'update'} ${r.docs.join(' / ')}`);
      if (rules.length > 12) out.push(`- … +${rules.length - 12} more rules`);
      if (cfg.always.length) out.push(`- any code change ⇒ update ${cfg.always.join(', ')}`);
      out.push('- update = replace what is no longer true, never append a note; history goes in the CHANGELOG, reasons in DECISIONS' + (cfg.stamp?.pattern ? ', and the date line holds only the date' : ''));
      out.push('- a changed flow ⇒ edit its Mermaid diagram in place; a new main flow ⇒ add a diagram (not prose alone)');
      if (flows) {
        const names = listFlows(root, flows).map((f) => f.slice(flows.dir.length + 1).replace(/\.mdx?$/i, ''));
        out.push(`- how a feature works for its users is in ${flows.dir}/<name>.md${names.length ? ` (${names.slice(0, 20).join(', ')}${names.length > 20 ? `, +${names.length - 20}` : ''})` : ' (none yet)'}. Asked how one works ⇒ read its file, check it against the code, answer from the user's side, fix the file if it is wrong.${flows.page ? ` People read them as ${flows.page}, which is rebuilt from the .md files by itself: never edit it, and point the user to it.` : ''} Built a feature with several steps, or changed how one works ⇒ write or update its file and tell the user the steps`);
      }
      if (cfg.language) out.push(`Docs language: ${cfg.language} (write and update docs in this language).`);
      if (cfg.handoff) out.push(`Session handoff: read ${cfg.handoff} before starting.`);
      try {
        const res = runGate({ root, cfg, files: changedFiles(root, {}) });
        if (!res.ok) out.push(`Out of step: ${res.problems.length} place(s) where docs lag uncommitted code changes (run ${cmd('docs-kit', 'check')}).`);
      } catch { /* ignore: not this session's problem */ }
    }
  }

  try { out.push(...codeMapNotes(cwd, root, out, cmd)); } catch { /* the map is a convenience: never break a session over it */ }
  return out;
}

function codeMapNotes(cwd, root, out, cmd) {
  let dir = root || cwd;
  for (let i = 0; i < 3 && !fs.existsSync(path.join(dir, 'codemap/graph.json')); i++) dir = path.dirname(dir);
  const map = path.join(dir, 'codemap');
  if (!fs.existsSync(path.join(map, 'graph.json'))) return [];
  const notes = [];
  const where = path.relative(cwd, map) || 'codemap';
  notes.push(`${out.length ? '' : '[vibe-kit] '}Code map: run \`node ${where}/query.mjs find "<words>"\` before searching the code.`);
  const g = JSON.parse(fs.readFileSync(path.join(map, 'graph.json'), 'utf8'));
  if (g.meta?.blueprint) return notes;

  const git = (repo, args) => { try { return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  let behind = 0;
  for (const r of g.meta?.repos || []) {
    const repo = path.join(dir, r.path);
    const head = r.head && git(repo, ['rev-parse', 'HEAD']);
    if (!head || head === r.head) continue;
    behind += Number(git(repo, ['rev-list', '--count', `${r.head}..${head}`])) || 1;
  }
  const off = process.env.CODEMAP_AUTO === '0' || git(dir, ['config', '--get', 'codemap.auto']) === 'false';
  const lock = path.join(map, '.cache/refresh.lock');
  const busy = fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < 15 * 60 * 1000;
  const refresh = pluginPath('skills/code-map/scripts/refresh.mjs');
  if (behind && busy) notes.push(`Code map: ${behind} commit(s) newer than the map; a background refresh is already running.`);
  else if (behind && !off && fs.existsSync(refresh)) {
    spawn(process.execPath, [refresh, dir, '--auto'], { cwd: dir, detached: true, stdio: 'ignore' }).unref();
    notes.push(`Code map: ${behind} commit(s) newer than the map; refreshing it in the background now (no tokens).`);
  } else if (behind) notes.push(`Code map: ${behind} commit(s) newer than the map (automatic refresh is off here).`);

  let p = null;
  try { p = JSON.parse(fs.readFileSync(path.join(map, '.cache/pending.json'), 'utf8')); } catch {}
  if (p) {
    const d = p.describe || {};
    const describe = (d.files || 0) + (d.routes || 0) + (d.review || 0), flows = (p.flows || []).length;
    if (describe || flows || p.unassigned || p.buildOk === false) {
      const parts = [];
      if (describe) parts.push(`${describe} file(s)/route(s) to describe or re-check`);
      if (flows) parts.push(`${flows} guided flow(s) to re-read`);
      if (p.unassigned) parts.push(`${p.unassigned} new file(s) outside every part`);
      if (p.buildOk === false) parts.push('a build that failed');
      notes.push(`Code map: background refreshes after commits left ${parts.join(', ')}. Its structure is current, but those descriptions may be missing or out of date; ${cmd('code-map', 'update')} finishes them. Mention this to the user once when the map comes up.`);
    }
  }
  return notes;
}
