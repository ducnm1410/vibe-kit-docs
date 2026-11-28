// SessionStart: if the repo has .docs-kit.json, add a short summary to context: docs rules, docs language, where the
// handoff lives, the code map, and docs currently out of step with uncommitted changes. No config ⇒ silent.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, repoRoot, gateModule } from './lib.mjs';

const input = await readInput();
const root = repoRoot(input.cwd);
if (!root || !fs.existsSync(path.join(root, '.docs-kit.json'))) process.exit(0);

const { loadConfig, runGate, changedFiles } = await import(gateModule());
let cfg;
try { cfg = loadConfig(root); } catch (e) {
  process.stderr.write(`[vibe-kit] .docs-kit.json is invalid — skipping the docs gate: ${e.message}\n`);
  process.exit(0);
}
const out = ['[vibe-kit] This repo keeps docs in step with code (.docs-kit.json):'];
for (const r of cfg.rules.slice(0, 12)) out.push(`- ${r.id}: changing ${r.code.join(', ')} ⇒ update ${r.docs.join(' / ')}`);
if (cfg.rules.length > 12) out.push(`- … +${cfg.rules.length - 12} more rules`);
if (cfg.always.length) out.push(`- any code change ⇒ update ${cfg.always.join(', ')}`);
if (cfg.language) out.push(`Docs language: ${cfg.language} (write and update docs in this language).`);
if (cfg.handoff) out.push(`Session handoff: read ${cfg.handoff} before starting.`);
if (fs.existsSync(path.join(root, 'codemap/graph.json'))) out.push('Code map: run `node codemap/query.mjs find "<words>"` before searching the code.');
try {
  const res = runGate({ root, cfg, files: changedFiles(root, {}) });
  if (!res.ok) out.push(`Out of step: ${res.problems.length} place(s) where docs lag uncommitted code changes (run /vibe-kit:docs-kit check).`);
} catch { /* ignore: not this session's problem */ }
process.stdout.write(out.join('\n') + '\n');
process.exit(0);
