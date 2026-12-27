// Flow docs (docs/flows/<name>.md: how one feature works, told from the user's side). On only in repos whose
// .docs-kit.json has `flows`: { "dir": "docs/flows", "entry": [globs of screens, routes, jobs, webhooks] }; "stop": "block" | "warn" overrides hooks.stop
// for the flow questions only; "page": "docs/flows/index.html" keeps an HTML page of the flows for people to read.
// The code behind a flow is an ordinary rule whose doc is that flow's file, usually "level": "warn": the git gate then
// only reminds, and the Stop hook asks Claude once per turn whether the flow changed.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { sessionLog, baselinePath, pluginPath } from './lib.mjs';

/** { dir, entry, stop, page, isDoc } or null when the repo does not use flow docs. */
export function flowSettings(cfg) {
  if (!cfg?.flows) return null;
  const dir = String(cfg.flows.dir || 'docs/flows').replace(/^\.\//, '').replace(/\/+$/, '');
  // README.md is the index and _TEMPLATE.md the template: neither describes a flow
  const isDoc = (f) => f.startsWith(dir + '/') && /\.mdx?$/i.test(f) && !/(^|\/)(_[^/]*|README\.mdx?)$/i.test(f);
  return { dir, entry: cfg.flows.entry || [], stop: cfg.flows.stop || cfg.hooks?.stop || 'block', page: cfg.flows.page || null, isDoc };
}

export const isFlowRule = (flows, rule) => !!flows && (rule.docs || []).some(flows.isDoc);

/** Flow docs that exist in the repo, repo-relative. */
export function listFlows(root, flows) {
  try {
    return fs.readdirSync(path.join(root, flows.dir), { recursive: true })
      .map((f) => `${flows.dir}/${String(f).split(path.sep).join('/')}`).filter(flows.isDoc).sort();
  } catch { return []; }
}

// ---------- what this session was already asked or told ----------
//   seen      lines of the edit log already judged, so each turn is asked only about its own edits
//   asked     new entry points already asked about
//   recapped  flow docs whose recap note was given this turn
//   scripted  flow docs a script wrote ⇒ hash of the version already counted, so each write counts for one turn only
const statePath = (sessionId) => sessionLog(sessionId).replace(/\.files$/, '.flows.json');
function readState(sessionId) {
  const empty = { seen: 0, asked: [], recapped: [], scripted: {} };
  try { return { ...empty, ...JSON.parse(fs.readFileSync(statePath(sessionId), 'utf8')) }; } catch { return empty; }
}
const writeState = (sessionId, s) => fs.writeFileSync(statePath(sessionId), JSON.stringify(s));

function isNewFile(root, sessionId, file) {
  let head = 'HEAD';
  try { head = JSON.parse(fs.readFileSync(baselinePath(sessionId), 'utf8')).head || head; } catch { /* no baseline */ }
  try { execFileSync('git', ['-C', root, 'cat-file', '-e', `${head}:${file}`], { stdio: 'ignore' }); return false; } catch { return fs.existsSync(path.join(root, file)); }
}

/** At Stop: { changed: [{ doc, code }], fresh: [file] } for the edits since the last Stop, and marks them judged.
 *  `again`: the stop after a block, where nothing can be asked; open questions then wait for the next turn.
 *  `edits`: every logged edit in order (repo-relative, null outside the repo); `otherDocs`: docs a script wrote. */
export function flowQuestions({ root, cfg, flows, sessionId, edits, otherDocs, again, matchAny }) {
  const state = readState(sessionId);
  const turn = [...new Set(edits.slice(state.seen).filter(Boolean))];
  const code = turn.filter((f) => matchAny(f, cfg.code) && !matchAny(f, cfg.ignore) && !matchAny(f, cfg.docs));
  const hash = (f) => { try { return createHash('sha1').update(fs.readFileSync(path.join(root, f))).digest('hex'); } catch { return 'gone'; } };
  const scripted = Object.fromEntries([...otherDocs].filter(flows.isDoc).map((f) => [f, hash(f)]));
  const written = new Set([...turn.filter(flows.isDoc), ...Object.keys(scripted).filter((f) => scripted[f] !== state.scripted[f])]);
  const rules = cfg.rules.filter((r) => isFlowRule(flows, r));
  const hits = (r) => code.filter((f) => matchAny(f, r.code) && !matchAny(f, r.ignore || []));

  const changed = rules.map((r) => ({ doc: r.docs.find(flows.isDoc), code: hits(r) })).filter((c) => c.code.length && !written.has(c.doc));
  const covered = new Set(rules.flatMap(hits));
  const fresh = written.size ? [] : code.filter((f) => matchAny(f, flows.entry) && !covered.has(f) && !state.asked.includes(f) && isNewFile(root, sessionId, f));

  if (again && (changed.length || fresh.length)) {
    writeState(sessionId, { ...state, recapped: [] });
    return { changed: [], fresh: [] };
  }
  writeState(sessionId, { seen: edits.length, asked: [...state.asked, ...fresh], recapped: [], scripted });
  return { changed, fresh };
}

const some = (list) => list.slice(0, 5).join(', ') + (list.length > 5 ? ` (+${list.length - 5})` : '');
const RECAP = 'in the language they write in, 3–7 steps, using the words on screen: what runs by itself, what they have to click, and what happens then';

/** The question as text; '' when there is nothing to ask. */
export function flowReason({ changed, fresh }, flows) {
  if (!changed.length && !fresh.length) return '';
  const out = [`Flow docs (${flows.dir}/), asked once for this turn's edits:`];
  for (const c of changed) out.push(`- ${c.doc} describes code you changed (${some(c.code)}). If a step, who does it, what triggers it or a button changed, rewrite that step and the diagram in place. If none did, leave the file alone and say so in one short sentence.`);
  if (fresh.length) {
    out.push(`- new entry point(s) with no flow doc: ${some(fresh)}. If this is a flow with several steps, AI, a background job or an approval, write ${flows.dir}/<name>.md (from ${flows.dir}/_TEMPLATE.md if it exists): only the feature, as a description, a Mermaid flowchart and 3–8 steps, a person's steps starting in bold, list it in ${flows.dir}/README.md, and add a rule to .docs-kit.json: { "id": "flow-<name>", "code": [...], "docs": ["${flows.dir}/<name>.md"], "level": "warn" }. If it is plain create / read / update / delete or an internal helper, say so in one short sentence.`);
  }
  out.push(`- if you write or change a flow doc, tell the user how it works now, ${RECAP}. Link the file.`);
  return out.join('\n');
}

/** After an edit to a flow doc: a note asking for the recap, once per doc per turn. */
export function recapNote(sessionId, flows, doc) {
  if (!flows?.isDoc(doc)) return null;
  const state = readState(sessionId);
  if (state.recapped.includes(doc)) return null;
  writeState(sessionId, { ...state, recapped: [...state.recapped, doc] });
  return `[vibe-kit] ${doc} is a flow doc. It holds only the feature: a description, a flowchart and 3–8 steps, no lists of limits, error messages, permissions or file names. Check the steps against the code. In your final message, tell the user how the flow works now, ${RECAP}. If you changed an existing flow, say what is different. Link the file${flows.page ? ` and ${flows.page} (the page people read; it was rebuilt just now, never edit it)` : ''}.`;
}

/** Rebuild the HTML page after a write to a flow doc or their index. Returns a note when something needs looking at. */
export async function refreshPage(root, cfg, flows, doc) {
  if (!flows?.page || !doc.startsWith(flows.dir + '/') || !/\.mdx?$/i.test(doc) || /(^|\/)_[^/]*$/.test(doc)) return null;
  try {
    const { writePage } = await import(pathToFileURL(pluginPath('skills/docs-kit/scripts/build-flows.mjs')).href);
    const mine = (await writePage(root, cfg)).warnings.filter((w) => w.startsWith(`${doc}:`));
    return mine.length ? `[vibe-kit] ${flows.page}: ${mine.join('; ')}. Fix the Mermaid syntax, or draw it as a flowchart.` : null;
  } catch (e) { return `[vibe-kit] ${flows.page} was not rebuilt: ${e.message}`; }
}
