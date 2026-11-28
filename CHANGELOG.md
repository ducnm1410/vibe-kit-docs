# Changelog

Mọi thay đổi của vibe-kit. Định dạng [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), phiên bản [SemVer](https://semver.org/lang/vi/).

## [0.1.0] - 2026-11-28

### Added
- Plugin `vibe-kit` (cài bằng `/plugin marketplace add ducnm1410/vibe-kit`).
- Skill **docs-kit**: chế độ `init` · `adopt` · `check` · `install-gate` · `tune`; tự chọn mức small / medium / large theo repo (`detect.mjs`, nhận doc có sẵn dưới tên khác); bộ mẫu 19 file docs tiếng Việt.
- Cổng **docs-gate.mjs**: luật code ⇒ docs, file luôn phải đổi, dòng ngày cập nhật, link hỏng; chạy với `--staged` / `--base` / `--files`; bỏ qua có lý do bằng `DOCS_SKIP`. Có `install-gate.mjs` để cài git pre-commit (`core.hooksPath`) và CI.
- Ba **hook**: `SessionStart` nhắc luật, `PostToolUse` ghi file sửa theo phiên, `Stop` chặn một lần khi docs chưa theo code (chế độ `block` / `warn` / `off`).
- Skill **docs**: `init` · `update` · `readme` · `audit` · `refactor`; luật của dự án thắng mặc định; đọc `.docs-kit.json` khi cập nhật.
- Skill **code-map**: bản đồ code tương tác ở `codemap/`; tự chuyển bản đồ cũ ở `floorplan/` (legacy).
- Skill **diagram**: hơn 50 loại sơ đồ tĩnh; skin ở `~/.vibe-kit/diagram/profiles/`, vẫn đọc marker `.diagram-design` cũ (legacy); lệnh `export-diagram` · `import-*` · `diagram-profile` · `diagram-doctor`.
- Docs của plugin trong `docs/` (cài đặt, từng skill, cấu hình, cổng, hook, phát triển, xử lý sự cố); test hook + cổng; `tools/check.mjs`.
