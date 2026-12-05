// SessionStart (Claude Code): adds the docs rules and code map notes from context.mjs to the session. Silent when
// the repo has neither .docs-kit.json nor a code map.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, repoRoot, recordBaseline, gateModule, docGlobs } from './lib.mjs';
import { sessionContext } from './context.mjs';

const input = await readInput();
// where the repo stands now, so the Stop hook can also see docs a script rewrites (lib.mjs → recordBaseline)
try {
  const root = repoRoot(input.cwd);
  if (root && fs.existsSync(path.join(root, '.docs-kit.json'))) {
    const { loadConfig, matchAny } = await import(gateModule());
    const globs = docGlobs(loadConfig(root));
    recordBaseline(root, input.session_id, (f) => matchAny(f, globs));
  }
} catch { /* never break a session over it */ }
const out = await sessionContext(input.cwd || process.cwd(), { agent: 'claude' });
if (out.length) process.stdout.write(out.join('\n') + '\n');
process.exit(0);
