---
paths:
  - "docs/**"
  - "*.md"
  - ".docs-kit.json"
---

# Quy trình docs (chi tiết của mục "Quy trình mọi thay đổi" trong CLAUDE.md)

## Docs đi cùng code

- Bảng "đổi gì ⇒ sửa doc nào" là `.docs-kit.json` → `rules`. Thêm thư mục code mới ⇒ thêm rule cho nó trong cùng commit.
- Sau khi sửa, quét mọi chỗ khác nhắc tới thứ vừa đổi: `grep -rn "<từ khoá>" docs *.md` — mọi dòng hiện ra phải nhất quán.
- Docs mô tả HIỆN TRẠNG. Việc chưa làm ở `docs/EXECUTION_PLAN.md` / `docs/specs/`.
- Số liệu (số route, số bảng, số file) đo lại, không chép.
- Mỗi doc có dòng `> Cập nhật lần cuối: YYYY-MM-DD`; sửa nội dung ⇒ sửa dòng đó (cổng kiểm).

## CHANGELOG

Keep a Changelog. Mỗi mục một dòng: `- **[mã việc]** Mô tả — file chính. (commit)`. Đổi DB ⇒ mục `Migration` + tên file.

## Bàn giao

- Khối ▶ của lượt mới THAY khối cũ trong CLAUDE.md; khối cũ chép nguyên văn lên đầu `docs/HANDOFF_LOG.md` (dưới `LOG:BEGIN`).
- Tối đa 2 khối ▶, mỗi khối ≤ 8 dòng. Ghi rõ việc đang dở: file nào, dừng ở đâu, bước tiếp.

## Cổng

`node scripts/docs-gate.mjs` chạy ở: hook Stop của Claude Code (plugin vibe-kit) · git pre-commit (`.githooks/pre-commit`) · CI (`.github/workflows/docs-gate.yml`).
Thay đổi không cần docs (đổi màu, sửa chữ) ⇒ `DOCS_SKIP="<lý do>"`, lý do phải cụ thể.
