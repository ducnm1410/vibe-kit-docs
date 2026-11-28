# Tài liệu {{TEN_DU_AN}}

> Cập nhật lần cuối: {{YYYY-MM-DD}}
> Mục lục mọi tài liệu. Docs mô tả HIỆN TRẠNG; việc chưa làm nằm ở EXECUTION_PLAN / specs.

| Tài liệu | Trả lời câu hỏi | Sửa khi |
|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Gồm những khối nào, ranh giới, ai phụ thuộc ai | Thêm / tách / gộp module, đổi phân quyền |
| [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) | Hệ thống chạy thế nào: hạ tầng, job nền, luồng dữ liệu | Đổi hạ tầng, job, pipeline, cache, dịch vụ ngoài |
| [API.md](API.md) | Máy chủ nhận những yêu cầu nào | Thêm / sửa / xoá route, đổi tham số / quyền / lỗi |
| [DATA_MODEL.md](DATA_MODEL.md) | Dữ liệu có hình dạng gì (hiện trạng) | Đổi bảng / cột / quan hệ |
| [DATABASE_CHANGES.md](DATABASE_CHANGES.md) | DB đã đổi gì, chạy chưa (lịch sử) | Mỗi file migration mới |
| [DECISIONS.md](DECISIONS.md) | Vì sao chọn vậy | Quyết định mới hoặc lật quyết định |
| [RUNBOOK.md](RUNBOOK.md) | Triển khai, theo dõi, xử lý sự cố | Đổi cách deploy, cảnh báo, sự cố mới |
| [COMMANDS.md](COMMANDS.md) | Mọi lệnh, lệnh nào ghi dữ liệu thật | Thêm / đổi script |
| [EXECUTION_PLAN.md](EXECUTION_PLAN.md) | Đang làm gì, tới đâu | Bắt đầu / xong một việc |
| [HANDOFF_LOG.md](HANDOFF_LOG.md) | Các phiên trước đã làm gì | Mỗi lượt bàn giao |
| [specs/](specs/) | Thiết kế chi tiết từng việc lớn | Trước khi code việc lớn |
| [diagrams/](diagrams/) | Sơ đồ các luồng chính | Đổi luồng có sơ đồ |

Bản đồ code tương tác: `codemap/` (chạy `/vibe-kit:code-map`, không commit).
