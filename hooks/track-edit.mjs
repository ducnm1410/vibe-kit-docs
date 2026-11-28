// PostToolUse: ghi lại đường dẫn file Claude vừa sửa trong phiên này (để hook Stop chỉ xét việc của phiên này,
// không bị nhiễu bởi file các phiên song song đang sửa dở).
import fs from 'node:fs';
import { readInput, sessionLog } from './lib.mjs';

const input = await readInput();
const p = input?.tool_input?.file_path || input?.tool_input?.notebook_path;
if (p) {
  try { fs.appendFileSync(sessionLog(input.session_id), p + '\n'); } catch { /* không chặn công việc */ }
}
process.exit(0);
