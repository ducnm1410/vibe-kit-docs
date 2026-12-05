// Stop: Claude is about to end its turn ⇒ run the docs gate on the files Claude edited this session, plus any doc
// that changed since the session began however it was written (a script, a generator) — see lib.mjs recordBaseline.
// Fail ⇒ block ONCE and say which docs to update; the next stop (stop_hook_active) only warns, so it never loops.
// Disable / warn only: "hooks": { "stop": "off" | "warn" } in .docs-kit.json.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, repoRoot, sessionLog, gateModule, relToRoot, changedSinceBaseline, docGlobs } from './lib.mjs';

const input = await readInput();
const root = repoRoot(input.cwd);
if (!root || !fs.existsSync(path.join(root, '.docs-kit.json'))) process.exit(0);

const { loadConfig, runGate, formatReport, matchAny } = await import(gateModule());
let cfg;
try { cfg = loadConfig(root); } catch (e) {
  process.stderr.write(`[vibe-kit] .docs-kit.json is invalid — skipping the docs gate: ${e.message}\n`);
  process.exit(0);
}
const mode = cfg?.hooks?.stop || 'block';
if (mode === 'off') process.exit(0);

const log = sessionLog(input.session_id);
if (!fs.existsSync(log)) process.exit(0);
const files = [...new Set(fs.readFileSync(log, 'utf8').split('\n').filter(Boolean)
  .map((f) => relToRoot(root, f))
  .filter(Boolean))];
if (!files.length) process.exit(0);

// Docs written by a script (not Edit/Write) since the session began count as updated too. They only satisfy the
// rules: their date line and links are not judged, because this set also holds docs a `git pull` / rebase brought in
// from other people, whose "Last updated" is rightly not today.
const globs = docGlobs(cfg);
const fromGit = new Set();
for (const f of changedSinceBaseline(root, input.session_id, (f) => matchAny(f, globs))) {
  if (!files.includes(f)) { files.push(f); fromGit.add(f); }
}

const skipVar = cfg.skipEnv || 'DOCS_SKIP';
if (process.env[skipVar]) process.exit(0);

const res = runGate({ root, cfg, files });
res.problems = res.problems.filter((p) => !(p.kind === 'stamp' && fromGit.has(p.doc)));
res.warnings = res.warnings.filter((w) => !fromGit.has(w.doc));
res.ok = res.problems.length === 0;
if (res.ok) process.exit(0);

const report = formatReport(res);
if (mode === 'warn' || input.stop_hook_active) {
  process.stderr.write(report + '\n');
  process.exit(0);
}
const reason = [
  report,
  '',
  'Docs did not follow the code (this repo\'s rules in .docs-kit.json). Before finishing:',
  '- update exactly the docs listed above to match the code as it is now (you can use /vibe-kit:docs update), plus the CHANGELOG and the "Last updated" line;',
  '- when the change adds or alters a flow, module, data path or table, edit the Mermaid diagram in that doc in place (or add one for a new main flow), not just the prose;',
  '- if this change genuinely needs no docs (e.g. a color or copy tweak), tell the user why instead of editing docs for the sake of it.',
].join('\n');
process.stdout.write(JSON.stringify({ decision: 'block', reason }));
process.exit(0);
