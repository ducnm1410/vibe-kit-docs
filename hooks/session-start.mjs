// SessionStart: repo có .docs-kit.json ⇒ đưa vào ngữ cảnh một tóm tắt ngắn: luật docs, nơi bàn giao, bản đồ code,
// và docs đang lệch (nếu có file đổi chưa commit). Không có config ⇒ im lặng.
import fs from 'node:fs';
import path from 'node:path';
import { readInput, repoRoot, gateModule } from './lib.mjs';

const input = await readInput();
const root = repoRoot(input.cwd);
if (!root || !fs.existsSync(path.join(root, '.docs-kit.json'))) process.exit(0);

const { loadConfig, runGate, changedFiles } = await import(gateModule());
let cfg;
try { cfg = loadConfig(root); } catch (e) {
  process.stderr.write(`[vibe-kit] .docs-kit.json hỏng, bỏ qua cổng docs: ${e.message}\n`);
  process.exit(0);
}
const out = ['[vibe-kit] Repo này giữ docs đi cùng code (.docs-kit.json):'];
for (const r of cfg.rules.slice(0, 12)) out.push(`- ${r.id}: đổi ${r.code.join(', ')} ⇒ sửa ${r.docs.join(' / ')}`);
if (cfg.rules.length > 12) out.push(`- … +${cfg.rules.length - 12} luật khác`);
if (cfg.always.length) out.push(`- mọi thay đổi code ⇒ cập nhật ${cfg.always.join(', ')}`);
if (cfg.handoff) out.push(`Bàn giao giữa các phiên: đọc ${cfg.handoff} trước khi làm.`);
if (fs.existsSync(path.join(root, 'codemap/graph.json'))) out.push('Bản đồ code: `node codemap/query.mjs find "<từ>"` trước khi tìm trong code.');
try {
  const res = runGate({ root, cfg, files: changedFiles(root, {}) });
  if (!res.ok) out.push(`Đang lệch: ${res.problems.length} chỗ docs chưa theo code trong file chưa commit (chạy /vibe-kit:docs-kit check).`);
} catch { /* bỏ qua: không phải lỗi của phiên */ }
process.stdout.write(out.join('\n') + '\n');
process.exit(0);
