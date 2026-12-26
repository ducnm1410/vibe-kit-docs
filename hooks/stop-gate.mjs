// Stop: Claude is about to end its turn ⇒ run the docs gate on the files Claude edited this session, plus any doc
// that changed since the session began however it was written (a script, a generator) — see lib.mjs recordBaseline.
// Fail ⇒ block ONCE and say which docs to update; the next stop (stop_hook_active) only warns, so it never loops.
// In a repo with flow docs it also asks, once per turn, whether the flows this turn touched changed (flows.mjs).
// Disable / warn only: "hooks": { "stop": "off" | "warn" } in .docs-kit.json.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, repoRoot, sessionLog, gateModule, relToRoot, changedSinceBaseline, docGlobs } from './lib.mjs';
import { flowSettings, flowQuestions, flowReason } from './flows.mjs';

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
const edits = fs.readFileSync(log, 'utf8').split('\n').filter(Boolean).map((f) => relToRoot(root, f));
const files = [...new Set(edits.filter(Boolean))];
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
// How long or how clean an existing doc is, is not this turn's job: track-edit.mjs already spoke up about new text.
res.warnings = res.warnings.filter((w) => !fromGit.has(w.doc) && !w.shape);
res.ok = res.problems.length === 0;

let flowText = '';
let flowMode = mode;
try {
  const flows = flowSettings(cfg);
  if (flows && flows.stop !== 'off') {
    flowMode = flows.stop;
    const q = flowQuestions({ root, cfg, flows, sessionId: input.session_id, edits, otherDocs: fromGit, again: !!input.stop_hook_active, matchAny });
    // a flow rule without "level": "warn" is already in the gate's own list
    q.changed = q.changed.filter((c) => !res.problems.some((p) => p.kind === 'rule' && p.docs.includes(c.doc)));
    flowText = flowReason(q, flows);
  }
} catch { /* a question is never worth breaking the stop */ }

const gateBlocks = !res.ok && mode !== 'warn' && !input.stop_hook_active;
const flowBlocks = !!flowText && flowMode !== 'warn'; // flowQuestions asks nothing on the stop after a block
if (!res.ok && !gateBlocks) process.stderr.write(formatReport(res) + '\n');
if (flowText && !flowBlocks) process.stderr.write(flowText + '\n');
if (!gateBlocks) {
  if (flowBlocks) process.stdout.write(JSON.stringify({ decision: 'block', reason: flowText }));
  process.exit(0);
}
const report = formatReport(res);
const reason = [
  report,
  '',
  'Docs did not follow the code (this repo\'s rules in .docs-kit.json). Before finishing:',
  '- in exactly the docs listed above, find the lines this change made false and replace or delete them (you can use /vibe-kit:docs update). Do not append a note about the change: docs state what is true now, the CHANGELOG gets one line on what changed;',
  cfg.stamp?.pattern
    ? '- if a listed doc is still right as it stands, say so and change only its "last updated" date;'
    : '- if a listed doc is still right as it stands, leave it and say so (this repo keeps no date line in its docs: do not add one);',
  '- when the change adds or alters a flow, module, data path or table, edit the Mermaid diagram in that doc in place (or add one for a new main flow), not just the prose;',
  '- if this change genuinely needs no docs (e.g. a color or copy tweak), tell the user why instead of editing docs for the sake of it.',
  ...(flowBlocks ? ['', flowText] : []),
].join('\n');
process.stdout.write(JSON.stringify({ decision: 'block', reason }));
process.exit(0);
