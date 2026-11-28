# API

> Cập nhật lần cuối: {{YYYY-MM-DD}}
> MỌI yêu cầu máy chủ nhận. Thêm / sửa / xoá route ⇒ sửa file này cùng commit (cổng docs kiểm).

## Quy ước chung

- **Gốc:** `{{/api}}` · **Định dạng:** JSON
- **Xác thực:** {{Bearer token / cookie phiên}} — thiếu ⇒ `401`
- **Phân quyền:** {{…}} — không đủ quyền ⇒ `403`
- **Lỗi:** `{ "error": "<mã>", "message": "<câu cho người đọc>" }`
- **Phân trang:** {{`?limit&cursor`}} · **Giới hạn tần suất:** {{…}}

## Tổng quan

| Nhóm | Số route | File |
|---|---|---|
| {{…}} | {{n}} | `{{api/routes/x.ts}}` |

## {{Nhóm 1}}

### `{{GET}} {{/api/resource}}`

{{Một câu: làm gì cho người gọi. Ghi rõ nếu GHI dữ liệu thật / gọi dịch vụ ngoài.}}

| | |
|---|---|
| Quyền | {{…}} |
| Tham số | `{{name}}` ({{kiểu, bắt buộc}}) — {{ý nghĩa}} |
| Trả về | `{{ shape }}` |
| Lỗi | `400` {{…}} · `404` {{…}} |
| Dùng bởi | {{màn / script}} |
