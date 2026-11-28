# diagram: sơ đồ tĩnh cho tài liệu

> Cập nhật lần cuối: 2026-11-28

Vẽ sơ đồ thành file HTML tự chứa (SVG bên trong), xuất được PNG / SVG / PDF, để nhúng vào docs, README, slide. Khác `code-map`: sơ đồ ở đây vẽ có chủ đích cho người đọc, không tự quét code và không tương tác.

## Gọi

```
/vibe-kit:diagram vẽ kiến trúc hệ thống: web → API → Supabase, BigQuery
/vibe-kit:diagram sequence luồng tạo campaign
/vibe-kit:export-diagram docs/diagrams/kien-truc.html png
/vibe-kit:import-mermaid docs/flow.mmd
```

## Loại sơ đồ

Hơn 50 loại, gồm: kiến trúc (và kiến trúc trước/sau) · flowchart · sequence · state machine · ER / schema DB · timeline · Gantt · swimlane · org chart · cây · quadrant · radar · Sankey · Venn · pyramid / funnel · treemap · heatmap · bar / line / scatter / box plot · user journey · service blueprint · deployment · Wardley map · fishbone · kanban · event modeling. Danh sách đầy đủ có trong `skills/diagram/SKILL.md`.

## Lệnh đi kèm

| Lệnh | Làm gì |
|---|---|
| `/vibe-kit:export-diagram <file.html> [png\|pdf\|svg]` | Xuất ra ảnh / PDF (cần Python 3) |
| `/vibe-kit:import-drawio` · `import-mermaid` · `import-excalidraw` · `import-plantuml` | Chuyển sơ đồ có sẵn sang cùng skin |
| `/vibe-kit:diagram-profile [list\|save\|load\|use]` | Quản lý skin (màu, font) |
| `/vibe-kit:diagram-doctor` | Kiểm cài đặt và skin |

## Skin (profile)

- Lần đầu dùng ở một dự án, skill hỏi để chỉnh skin (màu thương hiệu, font) thay vì dùng mặc định.
- Skin lưu ở `~/.vibe-kit/diagram/profiles/<tên>.md`. Dự án chọn skin bằng file `.diagram` ở gốc repo, nội dung `profile: <tên>`.
- **Tương thích bản cũ:** vẫn đọc file `.diagram-design` và skin cũ ở `~/.diagram-design/profiles/` (chỉ đọc, khi lưu thì ghi vào chỗ mới).

## Tiếng Việt

Nhãn viết bằng ngôn ngữ của bạn. Một số font mặc định (Geist, Instrument Serif) thiếu dấu tiếng Việt, nên skill dùng chuỗi dự phòng Geist → Be Vietnam Pro → Inter. Chi tiết ở `skills/diagram/references/style-guide.md`.
