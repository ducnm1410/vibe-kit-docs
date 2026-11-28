# Phát triển và phát hành

> Cập nhật lần cuối: 2026-11-28

## Cấu trúc

| Đường dẫn | Là gì |
|---|---|
| `.claude-plugin/plugin.json` | Tên, phiên bản, mô tả plugin |
| `.claude-plugin/marketplace.json` | Cho phép cài bằng `/plugin marketplace add ducnm1410/vibe-kit` |
| `hooks/hooks.json` + `hooks/*.mjs` | Ba hook (xem [hooks.md](hooks.md)) |
| `commands/*.md` | Lệnh `/vibe-kit:<tên>` đi kèm skill `diagram` |
| `skills/<tên>/SKILL.md` | Mỗi skill; tên thư mục phải trùng `name:` |
| `skills/docs-kit/scripts/` | `detect` · `install-gate` · `docs-gate` (+ test) |
| `skills/docs-kit/templates/` | Mẫu bộ docs, cùng đường dẫn đích |
| `skills/code-map/tests/` | Test của code-map |
| `tests/` | Test hook |
| `tools/check.mjs` | Tự kiểm trước khi phát hành |
| `.upstream-licenses/` + `THIRD_PARTY_NOTICES.md` | Giấy phép gốc phải giữ |

## Chạy kiểm

```bash
npm test          # test cổng docs + hook + code-map
npm run check     # manifest · tên skill · link · không còn dấu vết thương hiệu gốc
```

Cả hai phải qua trước khi tăng phiên bản. Không cần `npm install` vì repo không có dependency.

## Thử trên máy trước khi phát hành

```
/plugin marketplace add ~/Desktop/vibe-kit
/plugin install vibe-kit@vibe-kit
```

Mở phiên mới ở một repo thử, chạy `/vibe-kit:docs-kit init`, sửa một file code rồi xem hook Stop có chặn đúng không.

## Phát hành

1. Sửa code / docs, rồi cập nhật [CHANGELOG.md](../CHANGELOG.md).
2. Tăng `version` ở **cả** `.claude-plugin/plugin.json` và `.claude-plugin/marketplace.json`: sửa lỗi ⇒ tăng số cuối; thêm tính năng ⇒ tăng số giữa; đổi cách dùng không tương thích ⇒ tăng số đầu.
3. `npm test && npm run check`.
4. Commit, tag `vX.Y.Z`, push. Máy khác chạy `/plugin marketplace update vibe-kit`.

## Thêm một skill

1. `skills/<tên>/SKILL.md` với `name: <tên>` và `description` nói rõ **khi nào dùng và khi nào không** (để không giành việc với skill khác trong kit).
2. Thêm dòng vào bảng ở [README.md](../README.md) và một trang trong `docs/`.
3. `npm run check`.

## Nguồn gốc mã

Một số skill được phát triển tiếp từ mã nguồn mở MIT. Khi sửa, giữ nguyên `THIRD_PARTY_NOTICES.md` và `.upstream-licenses/`: đó là điều kiện của giấy phép gốc.
