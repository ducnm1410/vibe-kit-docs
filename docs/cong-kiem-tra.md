# Cổng docs: `docs-gate.mjs`

> Cập nhật lần cuối: 2026-11-28
> Một file Node, không cần cài thư viện. Nằm ở `skills/docs-kit/scripts/docs-gate.mjs` trong plugin; `install-gate` chép vào `scripts/docs-gate.mjs` của từng repo để git hook và CI chạy được mà không cần plugin.

## Kiểm gì

| # | Kiểm | Trượt khi | Mức |
|---|---|---|---|
| 1 | `rules` | File code khớp `code` của luật đổi, nhưng không file nào trong `docs` của luật đổi | chặn |
| 2 | `always` | Có file code đổi mà file `always` (vd CHANGELOG) không đổi | chặn |
| 3 | `stamp` | Doc vừa sửa có dòng ngày cập nhật khác hôm nay | chặn |
| 4 | link | Link tương đối trong `.md` vừa sửa trỏ tới file không có | cảnh báo |

Cổng **không** biết docs viết đúng hay sai, nó chỉ bắt việc quên sửa. Muốn bắt lệch nội dung thì chạy `/vibe-kit:docs audit` định kỳ (có thể đặt lịch bằng `/schedule`).

## Cách gọi

```bash
node scripts/docs-gate.mjs                    # file đổi chưa commit (đã sửa + đã add + file mới)
node scripts/docs-gate.mjs --staged           # chỉ file đã git add (pre-commit dùng)
node scripts/docs-gate.mjs --base origin/main # mọi thay đổi của nhánh so với main (CI dùng)
node scripts/docs-gate.mjs --files a.ts,b.md  # danh sách cho sẵn (thử luật)
node scripts/docs-gate.mjs --files-from list.txt
node scripts/docs-gate.mjs --json             # kết quả dạng JSON
node scripts/docs-gate.mjs --root ../repo-khac
```

**Mã thoát:** `0` qua · `1` trượt · `2` không chạy được (không phải repo git, chưa có `.docs-kit.json`, config hỏng).

## Bỏ qua có lý do

```bash
DOCS_SKIP="chỉ đổi màu nút" git commit -m "style: …"
```

Dùng cho thay đổi thật sự không ảnh hưởng hành vi. Lý do in ra log nên phải cụ thể. Dùng `DOCS_SKIP` thường xuyên là dấu hiệu luật quá rộng: chạy `/vibe-kit:docs-kit tune`.

## Git pre-commit

`install-gate` chép `.githooks/pre-commit` và chạy `git config core.hooksPath .githooks`. Đây là cấu hình **cục bộ từng máy**: người clone mới phải chạy lại lệnh đó. Repo đã dùng husky / lefthook / hook path khác thì installer không đè, mà báo bạn thêm dòng `node scripts/docs-gate.mjs --staged` vào hook có sẵn.

## CI

`.github/workflows/docs-gate.yml` chạy khi mở PR và khi push lên `main`: lấy lịch sử đầy đủ, so với base của PR (hoặc commit trước khi push). Đổi nhánh chính thì sửa `branches` trong file.
