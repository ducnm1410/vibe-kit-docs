# vibe-kit

Plugin Claude Code giúp **mọi dự án có đủ docs, và docs không bị bỏ lại khi code tiếp**.

Một lệnh để dựng cả bộ tài liệu cho repo (README, CLAUDE.md, kiến trúc, thiết kế hệ thống, API, dữ liệu, vận hành…). Sau đó có hook tự chạy: Claude sửa code mà quên sửa docs thì không được kết thúc lượt. Kèm bản đồ code tương tác và bộ vẽ sơ đồ tĩnh cho tài liệu.

> Cập nhật lần cuối: 2026-11-28 · Phiên bản 0.1.0 · [Lịch sử thay đổi](CHANGELOG.md)

## Trong plugin có gì

| Skill | Gọi | Làm gì |
|---|---|---|
| **docs-kit** | `/vibe-kit:docs-kit` | Khởi tạo bộ docs theo quy mô repo, viết bảng ánh xạ code ⇒ docs (`.docs-kit.json`), cài cổng kiểm tra vào git và CI |
| **docs** | `/vibe-kit:docs` | Viết, sửa, rà từng doc: CLAUDE.md, README, `docs/`; tách CLAUDE.md quá dài; tìm docs lệch code |
| **code-map** | `/vibe-kit:code-map` | Bản đồ code tương tác: mọi khối, file, route có tên và mô tả, nối bằng import và yêu cầu HTTP; hỏi đáp trên bản đồ |
| **diagram** | `/vibe-kit:diagram` | Sơ đồ tĩnh HTML/SVG cho docs và slide: kiến trúc, luồng, sequence, ER, timeline… hơn 50 loại |

| Hook (tự chạy, không cần gọi) | Khi nào | Làm gì |
|---|---|---|
| `SessionStart` | Mở phiên | Nhắc luật docs của repo, chỗ đọc bàn giao, docs nào đang lệch |
| `PostToolUse` | Claude sửa / tạo file | Ghi lại file vừa đổi trong phiên |
| `Stop` | Claude định kết thúc lượt | Code đổi mà doc tương ứng chưa đổi ⇒ chặn một lần, nói rõ phải sửa doc nào |

Mọi hook **im lặng** ở repo chưa có `.docs-kit.json`, nên cài plugin không ảnh hưởng dự án chưa dùng kit.

## Cài đặt

Trong Claude Code:

```
/plugin marketplace add ducnm1410/vibe-kit
/plugin install vibe-kit@vibe-kit
```

Repo private nên máy cần đăng nhập GitHub có quyền đọc repo (`gh auth login`). Chi tiết, cập nhật, gỡ: [docs/cai-dat.md](docs/cai-dat.md).

**Cần có:** Claude Code · Node.js ≥ 18 · git. Skill `diagram` cần Python 3 khi xuất PNG / PDF.

## Dùng nhanh

```
# Dự án mới / chưa có docs: dò repo, đề xuất danh sách file, hỏi rồi mới viết
/vibe-kit:docs-kit init

# Dự án đã có docs: chỉ thêm phần thiếu + cổng, không ghi đè
/vibe-kit:docs-kit adopt

# Docs có lệch code không?
/vibe-kit:docs-kit check

# Bản đồ code / sơ đồ
/vibe-kit:code-map
/vibe-kit:diagram vẽ luồng đăng nhập dạng sequence
```

Không cần nhớ lệnh: nói thường cũng được ("khởi tạo docs cho repo này", "vẽ bản đồ code", "docs có lệch không").

## Bộ docs được tạo

`docs-kit` chọn mức theo repo (đếm file code, có backend / DB / job nền / cấu hình deploy không). Bạn ép được mức bằng `--tier`.

| Mức | Khi nào | File |
|---|---|---|
| **small** | < 60 file code, một khối | README · CLAUDE.md · CHANGELOG · `.docs-kit.json` · cổng |
| **medium** | Có từ 2 khối (backend + DB…) hoặc > 60 file | + ARCHITECTURE · DECISIONS · COMMANDS · RUNBOOK · CONTRIBUTING · luật docs cho Claude · git hook · API (nếu có backend) · DATA_MODEL (nếu có DB) |
| **large** | > 400 file, hoặc backend + DB + job nền + deploy | + SYSTEM_DESIGN · DATABASE_CHANGES · EXECUTION_PLAN · HANDOFF_LOG · specs · SECURITY · CI |

Mỗi doc trả lời câu hỏi gì và khi nào phải sửa: [docs/bo-docs.md](docs/bo-docs.md).

## Giữ docs đi cùng code

Bốn tầng, từ mềm tới cứng:

1. **Luật trong CLAUDE.md**: Claude đọc mỗi lượt.
2. **Hook Claude Code** (plugin này): chặn Claude kết thúc lượt khi docs chưa theo.
3. **Git pre-commit** (`.githooks/pre-commit`): chặn cả người code tay.
4. **CI** (`.github/workflows/docs-gate.yml`): lưới cuối khi push / mở PR.

Cả bốn đọc chung một bảng `.docs-kit.json`. Cổng chỉ bắt được việc **quên sửa** docs; muốn bắt docs **sai nội dung** thì chạy định kỳ `/vibe-kit:docs audit`. Chi tiết: [docs/cong-kiem-tra.md](docs/cong-kiem-tra.md) · [docs/cau-hinh.md](docs/cau-hinh.md) · [docs/hooks.md](docs/hooks.md).

## Tài liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/cai-dat.md](docs/cai-dat.md) | Cài, cập nhật, gỡ, cài cho đồng đội, profile Claude Code khác nhau |
| [docs/docs-kit.md](docs/docs-kit.md) | Từng chế độ của `docs-kit`: init · adopt · check · install-gate · tune |
| [docs/bo-docs.md](docs/bo-docs.md) | Từng file docs: trả lời câu hỏi gì, khi nào sửa, mẫu nằm đâu |
| [docs/cau-hinh.md](docs/cau-hinh.md) | Mọi trường của `.docs-kit.json`, kèm ví dụ |
| [docs/cong-kiem-tra.md](docs/cong-kiem-tra.md) | Cổng `docs-gate.mjs`: cách gọi, mã thoát, bỏ qua có lý do, git hook, CI |
| [docs/hooks.md](docs/hooks.md) | Ba hook: làm gì, dữ liệu nằm đâu, tắt / chỉ cảnh báo |
| [docs/code-map.md](docs/code-map.md) | Bản đồ code: dựng, cập nhật, hỏi đáp, xuất file, kiểm tra sức khoẻ |
| [docs/diagram.md](docs/diagram.md) | Sơ đồ tĩnh: loại sơ đồ, skin / profile, xuất PNG/PDF |
| [docs/docs-skill.md](docs/docs-skill.md) | Skill `docs`: init · update · readme · audit · refactor |
| [docs/phat-trien.md](docs/phat-trien.md) | Cấu trúc repo, chạy test, tự kiểm, phát hành phiên bản mới |
| [docs/xu-ly-su-co.md](docs/xu-ly-su-co.md) | Lỗi thường gặp và cách sửa |

## Cấu trúc repo

```
.claude-plugin/     plugin.json + marketplace.json (khai báo plugin)
hooks/              hooks.json + 3 hook (session-start · track-edit · stop-gate)
skills/
  docs-kit/         SKILL.md · scripts/ (detect · install-gate · docs-gate) · templates/ (bộ docs mẫu)
  docs/             SKILL.md · rules/ · references/ · templates/
  code-map/         SKILL.md · scripts/ · assets/ (giao diện bản đồ) · tests/
  diagram/          SKILL.md · references/ · assets/ · scripts/
tests/              test cho hook
tools/check.mjs     tự kiểm trước khi phát hành
docs/               tài liệu của chính plugin
```

## Giấy phép

Mã nguồn thuộc ducnm1410, dùng nội bộ. Một số thành phần dựa trên mã nguồn mở: giấy phép gốc ở [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
