# Bộ docs: từng file để làm gì

> Cập nhật lần cuối: 2026-11-28
> Mẫu của mọi file nằm ở `skills/docs-kit/templates/` (cùng đường dẫn đích trong repo dự án).

## Tầng gốc

| File | Trả lời | Sửa khi | Mức |
|---|---|---|---|
| `README.md` | Là gì, cài, chạy, cấu hình | Đổi cách cài / chạy / biến môi trường | mọi mức |
| `CLAUDE.md` | Luật cho Claude ở mọi lượt + khối 🧭 bàn giao giữa các phiên | Mỗi lượt làm việc (khối bàn giao); đổi quy trình | mọi mức |
| `CHANGELOG.md` | Đã đổi gì, khi nào | Mọi thay đổi nhìn thấy được | mọi mức |
| `.docs-kit.json` | Đổi code vùng nào thì phải sửa doc nào | Thêm thư mục code mới, thêm doc mới | mọi mức |
| `CONTRIBUTING.md` | Nhánh, commit, review, test, bỏ qua cổng | Đổi quy trình làm việc | medium+ |
| `SECURITY.md` | Báo lỗ hổng, bí mật nằm đâu, phân quyền | Đổi chỗ lưu bí mật / quyền | large |
| `.claude/rules/docs-process.md` | Chi tiết quy trình docs, chỉ nạp khi Claude đụng docs | Đổi quy trình docs | medium+ |

## `docs/`

| File | Trả lời | Sửa khi | Mức |
|---|---|---|---|
| `README.md` | Mục lục mọi doc | Thêm / bỏ doc | medium+ |
| `ARCHITECTURE.md` | Cấu trúc **code**: khối, ranh giới, phụ thuộc, phân quyền, luồng chính | Thêm / tách / gộp khối; đổi phân quyền | medium+ |
| `SYSTEM_DESIGN.md` | Hệ thống **lúc chạy**: hạ tầng, dịch vụ ngoài, job nền, luồng dữ liệu, cache, chịu lỗi | Đổi hạ tầng, job, pipeline, dịch vụ ngoài | large (medium nếu có job nền + backend) |
| `API.md` | Mọi yêu cầu máy chủ nhận: tham số, quyền, trả về, lỗi | Thêm / sửa / xoá route | khi có backend |
| `DATA_MODEL.md` | **Hiện trạng** dữ liệu: bảng, cột, quan hệ, quyền truy cập | Đổi bảng / cột | khi có DB |
| `DATABASE_CHANGES.md` | **Lịch sử** DB: mỗi migration, đã chạy chưa, ở đâu, ai duyệt | Mỗi migration mới | large + có DB |
| `DECISIONS.md` | Vì sao chọn vậy; đánh số, không xoá | Quyết định mới / lật quyết định | medium+ |
| `RUNBOOK.md` | Triển khai, theo dõi, sự cố thường gặp | Đổi cách deploy; sự cố mới | medium+ |
| `COMMANDS.md` | Mọi lệnh, lệnh nào ghi dữ liệu thật | Thêm / đổi script | medium+ |
| `EXECUTION_PLAN.md` | Đang làm gì, tới đâu; tick ☑ chỉ sau nghiệm thu | Bắt đầu / xong việc | large |
| `HANDOFF_LOG.md` | Khối bàn giao cũ, mới nhất ở trên | Mỗi lượt (chép khối cũ từ CLAUDE.md) | large |
| `specs/` | Thiết kế từng việc lớn, trước khi code | Trước việc lớn; khi thực tế lệch | large |
| `diagrams/` | Sơ đồ luồng chính (skill `diagram`) | Đổi luồng có sơ đồ | medium+ |

## Hai cặp hay nhầm

- **ARCHITECTURE và SYSTEM_DESIGN**: một bên là cấu trúc code (khối, ai import ai), một bên là hệ thống lúc chạy (máy chủ, DB, job, lịch). Dự án nhỏ gộp chung vào ARCHITECTURE.
- **DATA_MODEL và DATABASE_CHANGES**: một bên là ảnh chụp hiện trạng, một bên là lịch sử thay đổi. Sổ lịch sử đặc biệt cần khi DB dùng chung nhiều app hoặc không có môi trường thử.

## Nguyên tắc thêm file

Chỉ thêm doc khi thiếu nó thì người (hoặc AI) sẽ làm sai. Doc không ai đọc sẽ lệch khỏi code và gây hại nhiều hơn là không có.
