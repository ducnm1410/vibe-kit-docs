# Mô hình dữ liệu

> Cập nhật lần cuối: {{YYYY-MM-DD}}
> HIỆN TRẠNG dữ liệu. Lịch sử thay đổi ở [DATABASE_CHANGES.md](DATABASE_CHANGES.md).

## Sơ đồ quan hệ

```mermaid
erDiagram
  {{BANG_A}} ||--o{ {{BANG_B}} : "{{quan hệ}}"
```

## Bảng

### `{{ten_bang}}`

{{Một câu: bảng giữ gì, ai ghi, ai đọc.}}

| Cột | Kiểu | Ý nghĩa | Ghi chú |
|---|---|---|---|
| `id` | {{uuid}} | khoá chính | |
| `{{cot}}` | {{…}} | {{ý nghĩa nghiệp vụ}} | {{null được? mặc định? FK?}} |

**Index:** {{…}} · **Quyền truy cập (RLS / policy):** {{…}} · **Dữ liệu tham chiếu:** {{…}}

## Kho phân tích / bảng tổng hợp (nếu có)

| Bảng / view | Nguồn | Làm mới | Khoá |
|---|---|---|---|
| {{…}} | {{…}} | {{…}} | {{…}} |
