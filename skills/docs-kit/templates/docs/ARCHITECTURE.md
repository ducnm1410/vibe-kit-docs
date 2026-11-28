# Kiến trúc tổng thể

> Cập nhật lần cuối: {{YYYY-MM-DD}}
> Cấu trúc CODE: khối, ranh giới, phụ thuộc, phân quyền. Hệ thống lúc chạy (hạ tầng, job) ở [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md).

## 1. Bài toán

{{Dự án giải quyết việc gì, cho ai; trước khi có nó người dùng làm thế nào.}}

## 2. Nguyên tắc kiến trúc

{{3–5 nguyên tắc quyết định mọi lựa chọn bên dưới. Ví dụ: "đọc từ kho, ghi qua API nền tảng", "mọi luật dùng chung client+server nằm ở shared/".}}

1. **{{Nguyên tắc}}** — {{vì sao}}

## 3. Sơ đồ khối

{{Sơ đồ: docs/diagrams/architecture.svg (vẽ bằng /vibe-kit:diagram) hoặc Mermaid.}}

```mermaid
flowchart LR
  UI[{{Giao diện}}] --> API[{{Máy chủ}}]
  API --> DB[({{Cơ sở dữ liệu}})]
  API --> EXT[{{Dịch vụ ngoài}}]
```

## 4. Các khối

| Khối | Thư mục | Trách nhiệm | Được phép phụ thuộc |
|---|---|---|---|
| {{Giao diện}} | `{{src/}}` | {{…}} | {{shared/}} |
| {{Máy chủ}} | `{{api/}}` | {{…}} | {{shared/, lib/}} |
| {{Dùng chung}} | `{{shared/}}` | {{…}} | không gì |

### Ranh giới bắt buộc

- {{Ví dụ: client không import code server; guard: test X}}

## 5. Phân quyền

| Lớp | Kiểm ở đâu | Quy tắc |
|---|---|---|
| Đăng nhập | `{{file}}` | {{…}} |
| Quyền theo đối tượng (project / tổ chức) | `{{file}}` | {{…}} |
| Quyền tính năng | `{{file}}` | {{…}} |

## 6. Luồng chính

{{Mỗi luồng 3–7 bước, từ hành động người dùng tới tác dụng cuối. Luồng chi tiết → docs/diagrams/.}}

### 6.1 {{Tên luồng}}

1. {{…}}

## 7. Màn hình / điểm vào

| Màn / điểm vào | File | Dùng khối nào |
|---|---|---|
| {{…}} | `{{…}}` | {{…}} |
