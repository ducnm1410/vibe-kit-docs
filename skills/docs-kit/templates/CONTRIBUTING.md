# Đóng góp vào {{TEN_DU_AN}}

> Cập nhật lần cuối: {{YYYY-MM-DD}}

## Quy trình

1. Tạo nhánh từ `{{main}}`: `{{feat|fix|docs}}/<mô-tả-ngắn>`.
2. Code + **docs cùng commit** (bảng ánh xạ ở `.docs-kit.json`; cổng `node scripts/docs-gate.mjs` chặn nếu thiếu).
3. Chạy cổng: `{{lint}}` · `{{test}}` · `node scripts/docs-gate.mjs`.
4. Commit theo [Conventional Commits](https://www.conventionalcommits.org/): `feat(scope): …`, `fix(scope): …`, `docs: …`.
5. Mở PR, mô tả: vì sao · đổi gì · đã kiểm thế nào (dán kết quả lệnh).

## Quy ước code

- {{Ngôn ngữ / style / formatter}}
- {{Đặt tên file, thư mục}}
- {{Xử lý lỗi, log}}

## Kiểm thử

- {{Test nằm ở đâu, chạy thế nào, mức phủ tối thiểu}}

## Bỏ qua cổng docs

Chỉ khi thay đổi thật sự không ảnh hưởng hành vi (đổi màu, sửa chữ): `DOCS_SKIP="<lý do>" git commit …`. Lý do phải đọc được trong log.
