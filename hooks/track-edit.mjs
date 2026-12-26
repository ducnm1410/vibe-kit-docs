// PostToolUse: record the path of each file Claude edits in this session (edit tools, and files a shell command wrote), so the Stop hook only judges
// this session's work and is not confused by files other parallel sessions are editing.
// When the file is a doc of a repo with .docs-kit.json, also check the text just written (docs-gate.mjs lintShape) and
// tell Claude, as a note that never blocks, when it is too long or puts history into a current-state doc. When it is a
// flow doc, also ask for a recap to the user and rebuild the HTML page of the flows (flows.mjs).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readInput, sessionLog, repoRoot, relToRoot, gateModule, docGlobs, shellWrites } from './lib.mjs';
import { flowSettings, recapNote, refreshPage } from './flows.mjs';

const input = await readInput();
const p = input?.tool_input?.file_path || input?.tool_input?.notebook_path;
if (p) {
  try { fs.appendFileSync(sessionLog(input.session_id), p + '\n'); } catch { /* never block the work */ }
  try {
    const note = /\.mdx?$/i.test(p) && await docNote(input, p);
    if (note) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: note } }));
  } catch { /* a hint is never worth an error */ }
} else if (typeof input?.tool_input?.command === 'string') {
  try {
    const root = repoRoot(input.cwd);
    const files = root && fs.existsSync(path.join(root, '.docs-kit.json')) ? shellWrites(root, input.tool_input.command, input.duration_ms) : [];
    if (files.length) fs.appendFileSync(sessionLog(input.session_id), files.map((f) => path.join(root, f) + '\n').join(''));
    const notes = [];
    for (const f of files.filter((x) => /\.mdx?$/i.test(x)).slice(0, 10)) {
      const abs = path.join(root, f);
      const note = await docNote({ ...input, cwd: root, tool_input: { content: fs.readFileSync(abs, 'utf8') }, tool_response: null }, abs);
      if (note) notes.push(note);
    }
    if (notes.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: notes.join('\n\n') } }));
  } catch { /* never block the work */ }
}
process.exit(0);

async function docNote({ cwd, session_id: sessionId, tool_input: t, tool_response: res }, file) {
  const root = repoRoot(cwd);
  const doc = root && fs.existsSync(path.join(root, '.docs-kit.json')) && relToRoot(root, file);
  if (!doc) return null;
  const { loadConfig, lintShape, formatShape, matchAny } = await import(gateModule());
  const cfg = loadConfig(root);
  if (!matchAny(doc, docGlobs(cfg))) return null;
  let found;
  if (typeof t.content === 'string') found = lintShape(doc, t.content, cfg, { old: previousText(root, doc, res) });
  else {
    const edits = Array.isArray(t.edits) ? t.edits : [t];
    found = edits.flatMap((e) => lintShape(doc, String(e.new_string ?? ''), cfg, { old: String(e.old_string ?? '') }));
  }
  const flows = flowSettings(cfg);
  const notes = [await refreshPage(root, cfg, flows, doc), recapNote(sessionId, flows, doc)].filter(Boolean);
  if (!found.length) return notes.join('\n') || null;
  // line numbers here count within the edited text, not the file: leave them out
  const what = new Set(found.map((w) => formatShape({ ...w, count: 1 }).replace(`${doc}:${w.line}: `, '')));
  return [`[vibe-kit] The text just written to ${doc} does not fit that doc:`, ...[...what].map((w) => `- ${w}`),
    'Fix what you wrote (leave the rest of the file alone). If a "date" is really a version or a value, ignore this.',
    ...notes].join('\n');
}

/** What the file held before a Write; undefined for a new file. */
function previousText(root, doc, res) {
  if (typeof res?.originalFile === 'string') return res.originalFile;
  try { return execFileSync('git', ['-C', root, 'show', `HEAD:${doc}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }); } catch { return undefined; }
}
