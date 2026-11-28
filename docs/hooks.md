# Hook của plugin

> Cập nhật lần cuối: 2026-11-28
> Khai báo ở `hooks/hooks.json`. Claude Code tự chạy khi plugin được bật. Mọi hook thoát ngay, không in gì, ở repo không có `.docs-kit.json`.

| Hook | Sự kiện | File | Làm gì | Hết giờ |
|---|---|---|---|---|
| Nhắc luật | `SessionStart` | `hooks/session-start.mjs` | Đưa vào ngữ cảnh: các luật trong `.docs-kit.json`, nơi bàn giao, lệnh tra bản đồ code (nếu có `codemap/`), số chỗ docs đang lệch trong file chưa commit | 15 s |
| Ghi file sửa | `PostToolUse` (Edit · Write · MultiEdit · NotebookEdit) | `hooks/track-edit.mjs` | Ghi đường dẫn file Claude vừa sửa vào `$TMPDIR/vibe-kit/<session_id>.files` | 10 s |
| Chặn kết thúc | `Stop` | `hooks/stop-gate.mjs` | Chạy cổng trên đúng các file phiên này sửa; trượt ⇒ trả `decision: block` kèm danh sách doc phải sửa | 30 s |

## Hook Stop chi tiết

- **Chỉ xét file chính phiên này sửa**, không xét cả working tree. Nhờ vậy nhiều phiên Claude song song trên cùng repo không chặn nhầm nhau.
- **Chặn tối đa một lần mỗi lượt.** Khi Claude dừng lần nữa (`stop_hook_active = true`), hook chỉ in cảnh báo ra stderr rồi cho qua, nên không có vòng lặp vô hạn.
- Lời nhắc bảo Claude: sửa đúng doc theo hiện trạng code, cập nhật CHANGELOG và dòng ngày; còn nếu thay đổi không cần docs thì nói rõ lý do với bạn thay vì sửa docs cho có.
- `.docs-kit.json` hỏng ⇒ in một dòng cảnh báo, không chặn.

## Tắt hoặc nới

| Muốn | Làm |
|---|---|
| Chỉ cảnh báo, không chặn | `"hooks": { "stop": "warn" }` trong `.docs-kit.json` |
| Tắt hook Stop cho repo này | `"hooks": { "stop": "off" }` |
| Tắt cả plugin tạm thời | `/plugin` → chọn vibe-kit → Disable |

## Dữ liệu hook ghi

Chỉ một file danh sách đường dẫn mỗi phiên, ở thư mục tạm của hệ điều hành (`$TMPDIR/vibe-kit/`), không chứa nội dung file. Hệ điều hành tự dọn thư mục tạm.
