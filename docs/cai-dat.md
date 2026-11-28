# Cài đặt

> Cập nhật lần cuối: 2026-11-28

## Cần có

| Thứ | Vì sao | Kiểm |
|---|---|---|
| Claude Code | chạy plugin | `claude --version` |
| Node.js ≥ 18 | mọi script và hook | `node --version` |
| git | cổng docs đọc thay đổi qua git | `git --version` |
| GitHub CLI đã đăng nhập | repo plugin là private | `gh auth status` |
| Python 3 (tuỳ chọn) | `diagram` xuất PNG / PDF | `python3 --version` |

## Cài

Trong một phiên Claude Code:

```
/plugin marketplace add ducnm1410/vibe-kit
/plugin install vibe-kit@vibe-kit
```

Kiểm: gõ `/vibe-kit:` sẽ thấy 4 skill `docs-kit` · `docs` · `code-map` · `diagram`. Hook có hiệu lực từ phiên mới tiếp theo.

### Cài từ thư mục trên máy (khi đang sửa plugin)

```
/plugin marketplace add ~/Desktop/vibe-kit
/plugin install vibe-kit@vibe-kit
```

Sửa file xong: `/plugin marketplace update vibe-kit` rồi mở phiên mới.

## Nhiều profile Claude Code

Mỗi thư mục cấu hình (vd `~/.claude`, `~/.claude-work`, `~/.claude-personal`) có danh sách plugin riêng. Chạy hai lệnh cài ở **mỗi** profile bạn dùng. Đây là cách thay cho việc chép skill lẻ vào `~/<profile>/skills/`, vì chép lẻ thì các bản sẽ lệch nhau theo thời gian.

## Cập nhật

```
/plugin marketplace update vibe-kit
```

Phiên bản ghi ở `.claude-plugin/plugin.json`; thay đổi từng bản ở [CHANGELOG.md](../CHANGELOG.md).

## Gỡ

```
/plugin uninstall vibe-kit@vibe-kit
/plugin marketplace remove vibe-kit
```

Gỡ plugin **không** xoá file đã sinh trong các repo (docs, `.docs-kit.json`, `scripts/docs-gate.mjs`, `.githooks/`). Các file đó thuộc repo và vẫn chạy được không cần plugin: git hook và CI chỉ cần Node.

## Cho đồng đội

1. Cấp quyền đọc repo `ducnm1410/vibe-kit` trên GitHub.
2. Họ chạy hai lệnh cài ở trên.
3. Repo dự án đã có `.githooks/` thì mỗi người clone chạy thêm `git config core.hooksPath .githooks` một lần (ghi trong CONTRIBUTING của dự án).

## Thay cho các skill cũ

Plugin này thay các skill cài lẻ trước đây. Sau khi cài và thử ổn, xoá các bản lẻ để Claude không phải chọn giữa hai skill giống nhau:

| Bản lẻ cũ | Thay bằng |
|---|---|
| `dev-docs` | `vibe-kit:docs` |
| `agent-md-refactor` | `vibe-kit:docs refactor` |
| `diagram-design` (cả bản trong `.claude/skills/` của từng dự án) | `vibe-kit:diagram` (đọc được marker `.diagram-design` và profile cũ ở `~/.diagram-design/profiles/`) |
| floorplan | `vibe-kit:code-map` (bản đồ cũ ở thư mục `floorplan/` được nhận và chuyển sang `codemap/`) |
