# Xử lý sự cố

> Cập nhật lần cuối: 2026-11-28

| Triệu chứng | Nguyên nhân hay gặp | Sửa |
|---|---|---|
| `/plugin marketplace add` báo không tìm thấy repo | Repo private, máy chưa đăng nhập GitHub đúng tài khoản | `gh auth login`, rồi kiểm `gh repo view ducnm1410/vibe-kit` |
| Gõ `/vibe-kit:` không thấy skill | Cài ở profile Claude Code khác | Cài lại ở profile đang dùng ([cai-dat.md](cai-dat.md#nhiều-profile-claude-code)) |
| Hook không chạy | Chưa mở phiên mới sau khi cài, hoặc repo chưa có `.docs-kit.json` | Mở phiên mới; chạy `/vibe-kit:docs-kit init` hoặc `adopt` |
| Hook Stop chặn hoài | Luật quá rộng (vd mọi file giao diện đòi sửa ARCHITECTURE) | `/vibe-kit:docs-kit tune`; tạm thời `"hooks": {"stop": "warn"}` |
| Hook Stop không chặn dù quên docs | Glob trong `rules` không khớp file thật | `node scripts/docs-gate.mjs --files <file vừa đổi>`; sửa glob |
| `docs-gate: chưa có .docs-kit.json` (mã 2) | Repo chưa dùng kit | `docs-kit init` / `adopt` |
| `docs-gate: dòng ngày cập nhật ghi …` | Sửa doc mà quên sửa dòng `Cập nhật lần cuối` | Sửa dòng đó thành hôm nay |
| Commit bị chặn khi chỉ đổi màu | Thay đổi thuần giao diện | `DOCS_SKIP="đổi màu nút" git commit …`, hoặc thêm `ignore` cho vùng đó |
| Đồng đội commit không bị chặn | `core.hooksPath` là cấu hình từng máy | Họ chạy `git config core.hooksPath .githooks` một lần; CI vẫn bắt |
| Bản đồ code không mở | Cổng 4378 bận, hoặc máy không truy cập được 127.0.0.1 | `node codemap/serve.mjs` để xem cổng thật; máy từ xa thì chạy trên máy mình |
| Ô Ask trên bản đồ báo thiếu CLI | Không thấy `claude` trên PATH | Cài Claude Code CLI, hoặc mở bằng `--claude <đường dẫn>` |
| Sơ đồ mất dấu tiếng Việt | Font thiếu glyph | Dùng chuỗi font dự phòng có Be Vietnam Pro (xem [diagram.md](diagram.md#tiếng-việt)) |
| `export-diagram` lỗi | Thiếu Python 3 hoặc thư viện xuất | `/vibe-kit:diagram-doctor` |
| `.docs-kit.json hỏng, bỏ qua cổng docs` | JSON sai cú pháp (thường là thiếu `\\` trong regex) | Sửa JSON; trong chuỗi JSON, `\d` phải viết là `\\d` |
