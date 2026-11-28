# Sổ thay đổi cơ sở dữ liệu

> Cập nhật lần cuối: {{YYYY-MM-DD}}
> Mỗi file migration một dòng: nội dung, đã chạy chưa, ở môi trường nào, ai duyệt. Hiện trạng bảng ở [DATA_MODEL.md](DATA_MODEL.md).

## Quy tắc

- Mọi thay đổi DB đi bằng file trong `{{migrations/}}` — không sửa tay trên console mà không có file.
- Chỉ **cộng thêm** khi có thể; xoá cột / bảng cần dòng trong DECISIONS.
- {{DB có dùng chung với app khác không? Có môi trường thử không?}}

## Sổ

| File | Trạng thái | Nội dung |
|---|---|---|
| `{{YYYYMMDD_ten.sql}}` | ✅ đã chạy {{dd.mm}} ({{ai}}, {{môi trường}}) / ⏳ chưa chạy | {{thêm bảng / cột gì, vì sao}} |
