// PostToolUse: record the path of each file Claude edits in this session, so the Stop hook only judges
// this session's work and is not confused by files other parallel sessions are editing.
import fs from 'node:fs';
import { readInput, sessionLog } from './lib.mjs';

const input = await readInput();
const p = input?.tool_input?.file_path || input?.tool_input?.notebook_path;
if (p) {
  try { fs.appendFileSync(sessionLog(input.session_id), p + '\n'); } catch { /* never block the work */ }
}
process.exit(0);
