# docs-kit: khởi tạo và giữ bộ docs

> Cập nhật lần cuối: 2026-11-28

`/vibe-kit:docs-kit [chế độ] [--tier small|medium|large|full] [--ci] [--dry-run]`. Không ghi tham số thì skill tự chọn chế độ. Nói thường cũng được ("khởi tạo docs", "docs có lệch không").

## Chế độ

| Chế độ | Khi nào | Kết quả |
|---|---|---|
| `init` | Repo chưa có bộ docs | Đủ bộ docs theo mức + `.docs-kit.json` + cổng |
| `adopt` | Repo đã có docs (≥ 5 file trong `docs/` hoặc có CLAUDE.md) | Chỉ thêm doc còn thiếu và cổng; map các doc có sẵn (kể cả tên khác, vd `API_ARCHITECTURE.md`) vào `.docs-kit.json` |
| `check` | Hỏi docs có lệch không | Chạy cổng; trượt thì sửa đúng doc được chỉ |
| `install-gate` | Chỉ cần cổng | Chép `scripts/docs-gate.mjs`, `.githooks/pre-commit`, đặt `core.hooksPath`, CI nếu `--ci` |
| `tune` | Cổng chặn sai hoặc bỏ sót | Chỉnh `rules` trong `.docs-kit.json`, thử lại bằng file thật |

## init / adopt: các bước

1. **Dò repo:** `detect.mjs` đếm file code / test, tìm backend, DB, job nền, giao diện, cấu hình deploy, dịch vụ ngoài, doc đã có, rồi đề xuất mức.
2. **Kế hoạch:** in bảng file (tạo mới / bổ sung / giữ nguyên) và **chờ bạn đồng ý**.
3. **Hiểu repo:** đọc README, manifest, điểm vào. Repo lớn thì dựng bản đồ bằng `code-map` để lấy danh sách khối, route, bảng.
4. **Viết docs** theo mẫu `skills/docs-kit/templates/`, điền bằng thông tin thật. Chỗ không kiểm được thì để `{{cần bổ sung: …}}`, không bịa.
5. **Viết `.docs-kit.json`** theo thư mục thật, rồi thử từng rule bằng một file thật.
6. **Cài cổng:** git hook (+ CI ở mức large hoặc khi có `--ci`).
7. **Sơ đồ** (mức medium trở lên): kiến trúc + 1–3 luồng chính vào `docs/diagrams/`.
8. **Kiểm và báo:** cổng qua, không link hỏng; liệt kê các chỗ `{{…}}` còn cần bạn điền. Skill **không tự commit**.

## Các quy tắc skill luôn giữ

- Không ghi đè doc có sẵn; luật riêng của repo thắng mẫu của kit.
- Viết bằng ngôn ngữ bạn đang dùng (tiếng Việt), trừ khi docs có sẵn dùng ngôn ngữ khác.
- Số liệu (số route, số bảng) phải đếm bằng lệnh rồi mới ghi.
- Mọi doc trong `docs/` có dòng `> Cập nhật lần cuối: YYYY-MM-DD`.

## Ví dụ

```
/vibe-kit:docs-kit init --tier medium
/vibe-kit:docs-kit adopt --ci
/vibe-kit:docs-kit check
/vibe-kit:docs-kit tune   # "cổng chặn cả khi tôi chỉ đổi màu nút"
```
