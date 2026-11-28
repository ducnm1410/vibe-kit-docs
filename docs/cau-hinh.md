# `.docs-kit.json`: bảng ánh xạ code ⇒ docs

> Cập nhật lần cuối: 2026-11-28
> Đặt ở gốc repo dự án. Hook, git pre-commit và CI đều đọc file này. Repo không có file này thì mọi hook im lặng.

## Ví dụ đầy đủ

```json
{
  "language": "vi",
  "tier": "medium",
  "handoff": "CLAUDE.md (khối 🧭)",
  "code": ["src/**", "api/**", "shared/**", "supabase/**", "scripts/**", "server.ts"],
  "docs": ["**/*.md", "docs/**"],
  "ignore": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "**/*.md"],
  "always": ["CHANGELOG.md"],
  "rules": [
    { "id": "api", "code": ["api/routes/**"], "docs": ["docs/API.md"], "why": "thêm / sửa / xoá yêu cầu máy chủ" },
    { "id": "db", "code": ["supabase/migrations/**"], "docs": ["docs/DATA_MODEL.md", "docs/DATABASE_CHANGES.md"] },
    { "id": "arch", "code": ["src/**"], "ignore": ["src/components/ui/**"], "docs": ["docs/ARCHITECTURE.md"] }
  ],
  "stamp": { "pattern": "Cập nhật lần cuối: (\\d{4}-\\d{2}-\\d{2})", "files": ["docs/**"] },
  "checkLinks": true,
  "skipEnv": "DOCS_SKIP",
  "hooks": { "stop": "block" }
}
```

## Các trường

| Trường | Bắt buộc | Mặc định | Ý nghĩa |
|---|---|---|---|
| `rules` | nên có | `[]` | Danh sách luật. Mỗi luật: `id` (tên ngắn), `code` (glob vùng code), `docs` (đổi **một trong** các file này là đủ), `why` (lý do, hiện khi trượt), `ignore` (glob loại riêng cho luật này) |
| `always` | không | `[]` | Có bất kỳ file code nào đổi ⇒ các file này phải đổi (thường là `CHANGELOG.md`) |
| `code` | không | `["**/*"]` | File nào tính là code. File không khớp sẽ không kích hoạt luật nào |
| `docs` | không | `["**/*.md","docs/**"]` | File nào tính là doc (không bao giờ bị tính là code) |
| `ignore` | không | test, spec, `__tests__`, `.md` | Loại khỏi "code": đổi những file này không đòi docs |
| `stamp.pattern` | không | — | Regex có **một nhóm bắt** là ngày `YYYY-MM-DD`. Doc vừa sửa có dòng khớp mà ngày khác hôm nay ⇒ trượt |
| `stamp.files` | không | mọi doc | Chỉ kiểm dòng ngày ở các file này |
| `checkLinks` | không | `true` | Cảnh báo (không chặn) link tương đối hỏng trong `.md` vừa sửa |
| `skipEnv` | không | `DOCS_SKIP` | Tên biến môi trường để bỏ qua cổng có lý do |
| `hooks.stop` | không | `block` | `block` chặn Claude một lần · `warn` chỉ in cảnh báo · `off` tắt hook Stop |
| `handoff` | không | — | Nơi đọc bàn giao; hook SessionStart nhắc Claude đọc |
| `language`, `tier` | không | — | Ghi chú cho skill `docs-kit` / `docs` (ngôn ngữ docs, mức đã chọn) |

## Glob

`**` khớp mọi tầng thư mục, `*` khớp trong một tầng, `?` một ký tự, `{a,b}` một trong hai. Đường dẫn không có ký tự đại diện khớp cả file đó lẫn mọi thứ bên trong nếu là thư mục (`supabase/migrations` = `supabase/migrations/**`). Đường dẫn tính từ gốc repo, dùng `/`.

## Viết luật tốt

- **Mỗi luật một vùng có doc chủ rõ ràng.** Route ⇒ API; migration ⇒ DATA_MODEL; deploy / cron ⇒ SYSTEM_DESIGN / RUNBOOK; scripts / manifest ⇒ COMMANDS.
- **Đừng bắt mọi thay đổi giao diện phải sửa docs.** Loại component dùng chung, style, icon bằng `ignore`, nếu không cổng sẽ phiền và mọi người sẽ quen dùng `DOCS_SKIP`.
- **Thử từng luật bằng file thật** sau khi viết: `node scripts/docs-gate.mjs --files api/routes/users.ts`. Glob gõ sai thì luật chết im lặng.
- Thêm thư mục code mới ⇒ thêm luật trong cùng commit.
