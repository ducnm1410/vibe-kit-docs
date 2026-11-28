# docs: viết, sửa và rà từng doc

> Cập nhật lần cuối: 2026-11-28

`/vibe-kit:docs [init|update|readme|audit|refactor] [--auto|--dry-run]`. Không ghi chế độ: chưa có CLAUDE.md ⇒ `init`, còn lại ⇒ `update`.

| Chế độ | Làm gì | Ghi file? |
|---|---|---|
| `init` | Dựng CLAUDE.md, README, `docs/` từ đầu theo quy mô repo. Muốn đủ bộ kèm cổng thì dùng `docs-kit init` | có (hỏi trước nếu đã có file) |
| `update` | Tìm docs lệch so với thay đổi gần đây (mặc định: nhánh hiện tại so với nhánh chính) và sửa. Repo có `.docs-kit.json` thì doc được ánh xạ mà chưa sửa là lỗi ưu tiên cao nhất | có (lỗi rõ thì sửa luôn, quy tắc mới thì hỏi) |
| `readme` | Viết mới hoặc chấm README theo checklist màn hình đầu | có / không |
| `audit` | Rà toàn bộ docs: lệch code, link chết, mục thừa, mâu thuẫn trong CLAUDE.md, đề xuất bản đồ / sơ đồ còn thiếu | **không**, chỉ báo cáo |
| `refactor` | Tách CLAUDE.md / AGENTS.md quá dài: tìm chỗ tự mâu thuẫn (hỏi bạn trước), đánh dấu luật thừa, giữ phần thiết yếu ở gốc, chuyển luật theo vùng sang `.claude/rules/<chủ-đề>.md` có `paths:` | có |

## Các quy tắc skill giữ

- **Luật của dự án thắng.** Khối bàn giao có ngày, dòng `Cập nhật lần cuối`, file tổng quan cố ý lặp lại route, CHANGELOG / DECISIONS có ngày: skill tôn trọng hết, không coi là lỗi.
- **Không lặp vô tình.** Một thông tin chỉ nên có một chỗ sở hữu; lặp có chủ đích thì phải có cổng giữ đồng bộ.
- **Luật theo vùng phải nằm ở `.claude/rules/` có `paths:`**, vì Claude Code chỉ tự nạp `CLAUDE.md` và `.claude/rules/`. File đặt thẳng trong `.claude/` sẽ không bao giờ được đọc.
- CLAUDE.md ≤ 200 dòng.
- Viết bằng tiếng Việt trừ khi docs có sẵn của repo dùng ngôn ngữ khác.

## `--auto`

Dùng khi một hook hoặc skill khác gọi `docs update` mà không có người ngồi duyệt. Khi đó có thêm 4 rào chắn: giới hạn số dòng đường nóng, luật chỉ được thêm khi lặp lại ≥ 2 lần, sổ luật đã gỡ, và tự chấm độ tin cậy ≥ 90% mới ghi.
