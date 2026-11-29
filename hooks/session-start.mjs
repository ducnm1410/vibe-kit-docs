// SessionStart (Claude Code): adds the docs rules and code map notes from context.mjs to the session. Silent when
// the repo has neither .docs-kit.json nor a code map.
import { readInput } from './lib.mjs';
import { sessionContext } from './context.mjs';

const input = await readInput();
const out = await sessionContext(input.cwd || process.cwd(), { agent: 'claude' });
if (out.length) process.stdout.write(out.join('\n') + '\n');
process.exit(0);
