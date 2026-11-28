// Stop: Claude định kết thúc lượt ⇒ chạy cổng docs trên đúng các file Claude sửa trong phiên.
// Trượt ⇒ chặn MỘT lần và nói cần sửa doc nào; lần dừng tiếp theo (stop_hook_active) chỉ cảnh báo, không lặp vô hạn.
// Tắt / chỉ cảnh báo: "hooks": { "stop": "off" | "warn" } trong .docs-kit.json.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, repoRoot, sessionLog, gateModule, relToRoot } from './lib.mjs';

const input = await readInput();
const root = repoRoot(input.cwd);
if (!root || !fs.existsSync(path.join(root, '.docs-kit.json'))) process.exit(0);

const { loadConfig, runGate, formatReport } = await import(gateModule());
let cfg;
try { cfg = loadConfig(root); } catch (e) {
  process.stderr.write(`[vibe-kit] .docs-kit.json hỏng, bỏ qua cổng docs: ${e.message}\n`);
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

const skipVar = cfg.skipEnv || 'DOCS_SKIP';
if (process.env[skipVar]) process.exit(0);

const res = runGate({ root, cfg, files });
if (res.ok) process.exit(0);

const report = formatReport(res);
if (mode === 'warn' || input.stop_hook_active) {
  process.stderr.write(report + '\n');
  process.exit(0);
}
const reason = [
  report,
  '',
  'Docs chưa đi cùng code (luật của repo trong .docs-kit.json). Trước khi kết thúc:',
  '- sửa đúng các doc ở trên theo hiện trạng code (có thể dùng /vibe-kit:docs update), cập nhật CHANGELOG và dòng ngày cập nhật;',
  '- nếu thay đổi không cần docs (vd chỉ đổi màu, đổi chữ), nói rõ lý do với người dùng thay vì sửa docs cho có.',
].join('\n');
process.stdout.write(JSON.stringify({ decision: 'block', reason }));
process.exit(0);
