# {{TEN_DU_AN}} — quy tắc làm việc

> {{MOT_CAU_MO_TA}} · Repo: {{REPO}} · Production: {{URL_PRODUCTION hoặc "chưa có"}}
> File này nạp ở MỌI lượt ⇒ chỉ giữ thứ áp cho mọi việc (≤ 200 dòng). Luật theo vùng code ở `.claude/rules/` (tự nạp khi đụng đúng file).

## 🧭 Bàn giao giữa các phiên — đọc trước tiên

> **Phiên gần nhất:** {{YYYY-MM-DD}} — {{việc vừa làm, 1 dòng}} · lịch sử: [docs/HANDOFF_LOG.md](docs/HANDOFF_LOG.md)
> Luật khối: tối đa 2 khối ▶, mỗi khối ≤ 8 dòng; lượt mới THAY khối cũ, khối cũ chép nguyên văn lên đầu HANDOFF_LOG.
>
> ### ▶ {{dd.mm}} — {{tên việc}} ({{trạng thái: chưa commit / đã push / đã deploy}})
> · Đã làm: {{…}}
> · Đang dở: {{file nào, dừng ở đâu, vì sao}}
> · **Kế tiếp:** {{bước tiếp theo cụ thể}}
>
> ### Trạng thái thường trực
> · {{Push nhánh nào = deploy? giờ cấm deploy? môi trường dùng chung?}}
> · {{Cách cài deps, chạy dev, biến môi trường bắt buộc}}

## Quy trình mọi thay đổi (bắt buộc — chi tiết: [.claude/rules/docs-process.md](.claude/rules/docs-process.md))

1. **Docs cùng commit với code.** Bảng "đổi gì ⇒ sửa doc nào" nằm ở `.docs-kit.json`; cổng `node scripts/docs-gate.mjs` kiểm (hook Claude Code + git pre-commit + CI). Docs mô tả HIỆN TRẠNG, số liệu đo lại.
2. **CHANGELOG** cho mọi thay đổi nhìn thấy được (Keep a Changelog). Đổi cấu trúc DB ⇒ mục `Migration` kèm tên file.
3. **Việc lớn có spec** ở `docs/specs/` + dòng trong `docs/EXECUTION_PLAN.md`; thực tế lệch ⇒ sửa spec TRƯỚC rồi mới code.
4. **Cổng trước khi tick xong:** `{{lệnh lint}}` · `{{lệnh test}}` · `node scripts/docs-gate.mjs` · đọc lại `git diff` · chạy đúng lệnh nghiệm thu của việc và dán kết quả vào commit message.
5. **Để lại dấu:** cập nhật khối 🧭 ở trên (thay, không chèn), EXECUTION_PLAN, CHANGELOG.
6. **Quyết định mới / lật quyết định cũ** ⇒ thêm dòng vào [docs/DECISIONS.md](docs/DECISIONS.md); không mở lại quyết định đã chốt khi không có lý do mới.

## Lệnh

```bash
{{lệnh cài deps}}
{{lệnh chạy dev}}
{{lệnh test}}
{{lệnh build}}
node scripts/docs-gate.mjs     # cổng docs — phải qua trước khi commit
```

Danh sách đầy đủ + lệnh nào GHI dữ liệu thật: [docs/COMMANDS.md](docs/COMMANDS.md).

## Bản đồ tài liệu

| Cần biết | Đọc |
|---|---|
| Khối nào, ranh giới ra sao | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| Hệ thống chạy thế nào (hạ tầng, job, luồng dữ liệu) | [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) |
| Máy chủ nhận những yêu cầu nào | [docs/API.md](docs/API.md) |
| Dữ liệu có hình dạng gì / DB đã đổi gì | [docs/DATA_MODEL.md](docs/DATA_MODEL.md) · [docs/DATABASE_CHANGES.md](docs/DATABASE_CHANGES.md) |
| Triển khai, sự cố | [docs/RUNBOOK.md](docs/RUNBOOK.md) |
| Vì sao chọn vậy | [docs/DECISIONS.md](docs/DECISIONS.md) |

<!-- Xoá dòng nào ứng với file docs không tạo cho dự án này. -->
