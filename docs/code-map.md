# code-map: bản đồ code tương tác

> Cập nhật lần cuối: 2026-11-28

Dựng `codemap/index.html`: một trang zoom được, trong đó mỗi khối, file và route có tên và mô tả một dòng bằng ngôn ngữ thường, nối với nhau bằng import và yêu cầu HTTP. Có ô Ask để hỏi đáp, các luồng dẫn từng bước, tour "Start here", và health check. Thư mục `codemap/` tự gitignore nên không bao giờ bị commit.

## Gọi

```
/vibe-kit:code-map              # dựng lần đầu, hoặc cập nhật nếu đã có
/vibe-kit:code-map --refresh    # chỉ đọc lại phần đổi
```

Nói thường cũng được: "vẽ bản đồ code", "app này nối với nhau thế nào", "cập nhật code map".

## Lần đầu chạy gì

1. **Quét** (`scan.mjs`): tìm repo, file, import, route, lời gọi HTTP, gói và host bên ngoài.
2. **Chia khối**: Claude viết `codemap/architecture.json` gồm 3–9 khối chính, khối con, dịch vụ ngoài, luồng và tour.
3. **Build** (`build.mjs`): kiểm phủ (< 10% file chưa gán), cảnh báo chữ kỹ thuật, khối quá to.
4. **Mô tả** (`describe.mjs`): sinh phiếu cho từng nhóm file; Claude (hoặc nhiều agent song song khi repo > 150 file) viết tên và mô tả cho mọi file và route.
5. **Việc gần đây** (`recent.mjs`): đánh dấu thẻ vừa đổi kèm ghi chú lý do.
6. **Mở** (`open.mjs`): chạy server cục bộ ở `http://127.0.0.1:4378` (hoặc cổng trống tiếp theo), tự tắt 2 giờ sau khi đóng tab cuối.

## Dùng bản đồ

| Muốn | Làm |
|---|---|
| Hỏi "luồng X chạy thế nào" | Ô **Ask** trên bản đồ (chạy `claude -p` chỉ đọc, trên tài khoản của bạn) |
| Bắt đầu từ một màn hình | Nút **Screens** |
| Xem vấn đề sức khoẻ | Nút **Health**: khoá trong code, bảng Supabase không RLS, route ai cũng gọi được, file quá lớn |
| Tra từ dòng lệnh | `node codemap/query.mjs find "<từ>"` · `show <file \| khối \| "GET /path">` · `path <a> <b>` · `overview` |
| Gửi cho người khác | Nút **Export**, hoặc `node codemap/serve.mjs --export [file] [--include flows,notes,recent,health]` (không kèm mã nguồn) |
| Dừng server | `node codemap/serve.mjs --stop` |

## Cho các phiên Claude sau

Build với `--claude-md` sẽ thêm một khối ngắn vào `CLAUDE.local.md` (file cá nhân, không commit). Khối này bảo các phiên sau tra `codemap/query.mjs` trước khi tìm trong code. Skill chỉ thêm khi bạn đồng ý. Muốn tắt hẳn: đặt `<!-- codemap:off -->` trong `CLAUDE.local.md`.

## Health check: đọc thế nào

Đây là bước kiểm tự động, không thay được một lần audit bảo mật. Hay báo động giả ở các chỗ sau:
- **Bảng "không có RLS"**: health chỉ đọc file migration. Bật RLS bằng tay trên console thì phải kiểm DB thật.
- **Câu SQL của BigQuery hoặc kho khác** (`CREATE TABLE IF NOT EXISTS`) có thể bị đọc nhầm thành bảng tên `if`.

## Bản đồ cũ

Repo có thư mục `floorplan/` (bản đồ cũ) sẽ được tự chuyển sang `codemap/` khi chạy lại, và khối cũ trong `CLAUDE.local.md` được thay bằng khối mới.
