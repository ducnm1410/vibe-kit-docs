---
name: docs-kit
description: "Bootstraps and enforces a complete documentation set for a project: README, CLAUDE.md with a session-handoff block, CHANGELOG, architecture, system design, API, data model, database change log, decisions, runbook, commands, execution plan, specs — sized to the repo — plus a docs gate (.docs-kit.json mapping code → docs) wired into Claude Code hooks, git pre-commit and CI so docs keep up with code. Use when the user wants to set up / initialize / standardize docs for a project ('khởi tạo docs', 'tạo bộ tài liệu', 'set up docs for this repo'), install or tune the docs gate, check docs drift against recent changes ('docs có lệch không'), or adopt the kit in an existing repo. For editing or auditing individual docs use the sibling skill `docs`; for an interactive codebase map use `code-map`; for static diagrams use `diagram`."
argument-hint: "[init|adopt|check|install-gate|tune] [--tier small|medium|large|full] [--ci] [--dry-run]"
---

# docs-kit

Một lệnh để dự án có **đủ docs** và **docs không bị bỏ lại** khi code tiếp. Kit gồm bốn skill cùng plugin:

| Skill | Vai trò ở đây |
|---|---|
| `docs-kit` (skill này) | Điều phối: chọn mức, tạo bộ docs, viết `.docs-kit.json`, cài cổng |
| `docs` | Viết / sửa / rà từng doc (CLAUDE.md, README, docs/) — gọi khi cần viết nội dung sâu hoặc tách CLAUDE.md |
| `code-map` | Bản đồ code tương tác — nguồn sự thật để viết ARCHITECTURE / API mà không phải đọc lại cả repo |
| `diagram` | Sơ đồ tĩnh cho `docs/diagrams/` |

Scripts (chạy bằng `node`, không cần cài gì): `${CLAUDE_SKILL_DIR}/scripts/detect.mjs` · `install-gate.mjs` · `docs-gate.mjs`.
Mẫu: `${CLAUDE_SKILL_DIR}/templates/`. Hook tự chạy của plugin: `hooks/` ở gốc plugin (SessionStart · PostToolUse · Stop).

## Nguyên tắc (áp cho mọi chế độ)

1. **Viết theo code thật.** Mọi câu trong docs phải kiểm được trong repo. Không biết ⇒ để `{{cần bổ sung: …}}` và liệt kê ở báo cáo cuối, không bịa. Mẫu chỉ là khung: xoá phần không áp dụng, không để lại `{{…}}` khi đã có câu trả lời.
2. **Không ghi đè docs có sẵn.** Doc đã có (kể cả dưới tên khác — `detect.mjs` báo `existingAs`) ⇒ chỉ bổ sung mục thiếu, giữ nguyên giọng và cấu trúc của repo. Luật của repo (CLAUDE.md, quy trình docs riêng) thắng mẫu của kit.
3. **Ngôn ngữ:** ngôn ngữ người dùng đang nói (tiếng Việt với người dùng này), trừ khi docs có sẵn của repo dùng ngôn ngữ khác. Code, lệnh, đường dẫn giữ nguyên.
4. **Số liệu đo, không chép:** số route, số bảng, số file — đếm bằng lệnh rồi mới ghi.
5. **Hỏi trước khi ghi lần đầu.** Cho người dùng xem kế hoạch file (bảng) và chờ đồng ý — trừ khi họ đã nói "làm luôn". Không commit / push trừ khi được bảo.
6. Mỗi doc `docs/*` có dòng `> Cập nhật lần cuối: YYYY-MM-DD` (ngày hôm nay).

## Chọn chế độ

| Chế độ | Khi nào |
|---|---|
| `init` | Repo chưa có bộ docs (không có CLAUDE.md hoặc `docs/` gần như trống) |
| `adopt` | Repo đã có docs đáng kể — chỉ thêm phần thiếu + cổng, map docs có sẵn vào `.docs-kit.json` |
| `check` | "docs có lệch không" — chạy cổng, báo và đề xuất sửa |
| `install-gate` | Chỉ cài / cập nhật cổng (script + git hook + CI) |
| `tune` | Cổng chặn sai / bỏ sót — chỉnh `rules` trong `.docs-kit.json` |

Không có tham số ⇒ chạy `detect.mjs`: có `.docs-kit.json` ⇒ `check`; `existingDocs` ≥ 5 hoặc có CLAUDE.md ⇒ `adopt`; còn lại ⇒ `init`. Nói chế độ đã chọn trong một dòng.

## init / adopt

### 1. Dò

`node ${CLAUDE_SKILL_DIR}/scripts/detect.mjs <root>` — mức đề xuất (small / medium / large), tín hiệu (backend, DB, job nền, giao diện, deploy, dịch vụ ngoài), kế hoạch file, doc đã có. `--tier` của người dùng thắng đề xuất; `full` = large + mọi file mẫu.

| Mức | File |
|---|---|
| small | README · CLAUDE.md · CHANGELOG · `.docs-kit.json` · cổng |
| medium | + docs/README · ARCHITECTURE · DECISIONS · COMMANDS · RUNBOOK · CONTRIBUTING · `.claude/rules/docs-process.md` · git hook; + API nếu có backend · DATA_MODEL nếu có DB · SYSTEM_DESIGN nếu có job nền + backend |
| large | + SYSTEM_DESIGN · DATABASE_CHANGES (nếu có DB) · EXECUTION_PLAN · HANDOFF_LOG · specs/_TEMPLATE · SECURITY · CI |

### 2. Kế hoạch → hỏi

Bảng: file · tạo mới / bổ sung / giữ · nguồn nội dung. Thêm 1 dòng mức đã chọn và vì sao. Chờ đồng ý.

### 3. Hiểu repo trước khi viết

- Đọc README / manifest / entrypoint / config deploy.
- Repo > ~50 file code ⇒ dựng bản đồ trước: gọi skill `code-map` (hoặc dùng `codemap/` nếu đã có: `node codemap/query.mjs overview`, `find`, `show`). Dùng nó để liệt kê khối, route, bảng, dịch vụ ngoài — đó là xương sống của ARCHITECTURE / API / SYSTEM_DESIGN.
- Repo lớn ⇒ chia viết docs cho subagent song song theo file (ARCHITECTURE, API, DATA_MODEL…), mỗi agent nhận: mẫu, nguyên tắc ở trên, đường dẫn bản đồ, danh sách file nguồn liên quan.

### 4. Viết docs từ mẫu

Mẫu ở `templates/` (cùng đường dẫn đích). Với từng file:
- **README** — câu đầu trả lời "là gì, cho ai"; bắt đầu nhanh chạy được thật (lệnh lấy từ manifest); bảng biến môi trường lấy từ `.env.example` / code đọc `process.env`.
- **CLAUDE.md** — ≤ 200 dòng; khối 🧭 bàn giao điền phiên đầu tiên (hôm nay: "khởi tạo docs bằng vibe-kit"); lệnh thật; bảng bản đồ tài liệu chỉ giữ dòng của file có tạo. Repo đã có CLAUDE.md ⇒ chỉ thêm mục còn thiếu (khối bàn giao, quy trình docs, bảng tài liệu), không viết lại.
- **ARCHITECTURE** — khối thật (thư mục thật), ranh giới thấy được trong import, phân quyền thấy được trong code, 1–3 luồng chính.
- **API** — mọi route (bản đồ code có danh sách; nếu không: grep định nghĩa route của framework). Đếm tổng và ghi.
- **DATA_MODEL / DATABASE_CHANGES** — từ file migration / schema; mỗi file migration một dòng trong sổ, trạng thái "chưa rõ đã chạy" nếu không kiểm được.
- **SYSTEM_DESIGN / RUNBOOK** — từ config deploy, cron, workflow CI, client gọi dịch vụ ngoài.
- **COMMANDS** — mọi script trong manifest; cột "Ghi?" đọc từ code của script (ghi DB / gọi API ghi ⇒ có).
- **DECISIONS** — quyết định thấy được (chọn DB, framework, nguyên tắc ghi trong comment); ghi "suy từ code" nếu không có nguồn rõ.
- **CHANGELOG** — một mục "khởi tạo docs"; repo có lịch sử git ⇒ có thể tóm 5–10 mốc chính dưới `## [trước khi có changelog]`.

### 5. `.docs-kit.json` — bảng ánh xạ

Từ `templates/docs-kit.json`, viết theo thư mục THẬT của repo (đừng để glob mẫu không khớp gì):
- `code`: mọi thư mục chứa code chạy thật. `ignore`: test, fixture, file sinh tự động.
- `rules`: mỗi vùng code ⇒ doc phải sửa. Ít nhất: route ⇒ API · migration ⇒ DATA_MODEL/DATABASE_CHANGES · deploy/cron ⇒ SYSTEM_DESIGN/RUNBOOK · scripts/manifest ⇒ COMMANDS · khối lõi ⇒ ARCHITECTURE. Vùng chỉ giao diện (component dùng chung, style) thường KHÔNG cần rule — đừng biến cổng thành phiền.
- `always`: `["CHANGELOG.md"]` (bỏ nếu repo không giữ changelog).
- `stamp.pattern` khớp dòng ngày repo đang dùng (repo có sẵn dòng kiểu khác ⇒ viết regex cho nó).
- `handoff`: nơi bàn giao (vd `CLAUDE.md (khối 🧭)`).
- Kiểm nhanh: `node ${CLAUDE_SKILL_DIR}/scripts/docs-gate.mjs --root <root> --files <một file code mỗi vùng>` phải báo đúng doc cần sửa.

### 6. Cài cổng

`node ${CLAUDE_SKILL_DIR}/scripts/install-gate.mjs <root> [--ci]` — chép `scripts/docs-gate.mjs`, `.githooks/pre-commit`, đặt `core.hooksPath` (nếu repo chưa dùng hook path khác), CI khi `--ci` hoặc mức large. Repo đã có hệ hook riêng (husky, lefthook) ⇒ không đè: thêm dòng `node scripts/docs-gate.mjs --staged` vào hook pre-commit của họ.

Hook Claude Code chạy sẵn qua plugin — không cần cài vào repo: mở phiên ⇒ nhắc luật; Claude sửa file ⇒ ghi lại; Claude định kết thúc lượt mà docs chưa theo ⇒ chặn một lần với danh sách doc cần sửa. Tắt / chỉ cảnh báo: `"hooks": { "stop": "off" | "warn" }`.

### 7. Sơ đồ

Mức medium trở lên: gọi skill `diagram` vẽ sơ đồ kiến trúc + 1–3 luồng chính vào `docs/diagrams/`, nhúng link vào ARCHITECTURE.

### 8. Kiểm và báo

1. `node scripts/docs-gate.mjs --files <mọi file vừa tạo>` — không báo link hỏng.
2. `grep -rn "{{" README.md CLAUDE.md docs/ CONTRIBUTING.md SECURITY.md` — mọi `{{…}}` còn lại là chỗ thật sự cần người dùng bổ sung.
3. Báo: bảng file (tạo / bổ sung / bỏ qua) · mức · số route / bảng / khối đã ghi · các chỗ `{{cần bổ sung}}` · cổng đã cài ở đâu · cách tắt. Gợi ý commit (không tự commit).

## check

`node scripts/docs-gate.mjs` (repo đã cài) hoặc `node ${CLAUDE_SKILL_DIR}/scripts/docs-gate.mjs --root <root>`; với nhánh: `--base origin/main`. Trượt ⇒ với từng mục, đọc diff của file code và sửa đúng doc được chỉ (dùng skill `docs` cho nội dung sâu), cập nhật CHANGELOG và dòng ngày, chạy lại tới khi qua. Cổng chỉ bắt "quên sửa"; nghi docs sai nội dung ⇒ đề xuất `/vibe-kit:docs audit`.

## tune

Đọc lần trượt người dùng than phiền. Chặn sai (thay đổi không cần docs) ⇒ thu hẹp `code` / thêm `ignore` cho rule đó. Bỏ sót ⇒ thêm rule. Chạy lại `docs-gate.mjs --files <ví dụ>` để chứng minh. Ghi thay đổi vào CHANGELOG (mục `Changed`).

## Bẫy

- Glob không khớp file nào ⇒ rule chết im lặng. Sau khi viết config, thử mỗi rule bằng một file thật.
- `core.hooksPath` là cấu hình cục bộ: người clone mới phải chạy `git config core.hooksPath .githooks` (ghi vào README / CONTRIBUTING).
- Repo nhiều phiên Claude song song: hook Stop chỉ xét file chính phiên đó sửa (log theo `session_id`) nên không bị nhiễu.
- `DOCS_SKIP` là lối thoát có chủ đích — luôn kèm lý do cụ thể.
