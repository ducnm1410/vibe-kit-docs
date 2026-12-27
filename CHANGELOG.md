# Changelog

All notable changes to vibe-kit. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning: [SemVer](https://semver.org/).

## [Unreleased]

## [0.10.0] - 2026-12-27

### Changed
- **A feature page holds only the feature.** A flow doc is now a description, a diagram of the flow and 3–8 steps, with what a person does marked. The tables of who does what, states and limits, and "easy to get wrong" are gone from the template; limits, error messages and permissions belong in the developer docs.
- **New design for the HTML page:** a front page with a picture of each flow, a side menu that holds many features, and for each feature the diagram with its steps beside it. Anything under a `##` heading is folded. Longer flow docs written before this keep all their content; Claude proposes a cleaner version and rewrites after a yes.

### Added
- **Groups of features:** `##` headings above the tables in `docs/flows/README.md` become groups in the page's menu and front page.

## [0.9.0] - 2026-12-26

### Added
- **The features as a page people can read: `docs/flows/index.html`.** One file built from the flow docs, with a list of features, search and drawn diagrams; the steps a person does stand out. It opens in any browser without a network.
- The `.md` files stay the source: Claude Code rebuilds the page after each write, `/vibe-kit:docs-kit page` does it anywhere else, and the gate warns when it is behind. Existing repos: run that command once; it adds `flows.page` to `.docs-kit.json` and refreshes the gate.
- ARCHITECTURE template: "Where to change what" and "Always true". API template: a request / response example, and a link instead of tables when the repo has an OpenAPI file.
- `shape.longOk`: docs that are long for a good reason and should not be marked again.

### Changed
- **No maximum length for docs.** A bigger codebase gets another level of files (an overview plus complex modules, API by route group), not a cut-down one, and nothing is dropped to save space. The 500-line mark now asks you to move or cut first and split last, skips API, DATA_MODEL and COMMANDS, and still never blocks.
- ARCHITECTURE holds only flows that cross modules. The API template no longer counts routes, because the count goes stale.
- `docs-kit adopt` reports long or mixed docs with a proposal and rewrites them only after a yes.

## [0.8.0] - 2026-12-26

### Added
- **Flow docs: `docs/flows/<name>.md` says how a feature works for the person using it.** One page per flow: what runs by itself, what you click, limits, and what is easy to get wrong, in the words on screen. `docs-kit` sets them up from the medium tier; `/vibe-kit:docs flow <feature>` writes one or answers "how does X work again" from it, checked against the code.
- Claude Code hooks for them, on with `flows` in `.docs-kit.json`. Claude is asked once per turn when a flow's code changed, or when a new screen, route or job has no flow; after writing a flow doc it tells you the new steps. A forgotten flow doc never refuses a push. Repos without the field are unaffected.

### Fixed
- **Code changed through a shell command now counts.** The Claude Code hooks only saw the edit tools, so a `sed -i` or a script could change code and end the turn with docs behind. Files a command wrote are now noted, and docs it wrote get the same checks.

## [0.7.2] - 2026-12-23

### Fixed
- The Stop hook and session-start rules mention the date line only in repos that use one (`stamp` in `.docs-kit.json`). A repo that keeps no dates in its docs was told to change a line it does not have.

## [0.7.1] - 2026-12-23

### Fixed
- `/vibe-kit:docs refactor docs` checks docs against the current code, not against the old doc. It lists routes, tables, commands and jobs from the code, fixes what is wrong, adds what is missing, and reports what the code cannot confirm.

## [0.7.0] - 2026-12-23

### Added
- **Each doc holds only its own kind of content.** One table (`skills/docs/rules/doc-types.md`) says what every doc holds, what goes elsewhere, and how long it may be. `docs-kit` and `docs` read it before writing.
- `/vibe-kit:docs refactor docs [path]` slims docs that grew long or mixed. It shows a keep / move / delete table and waits for your OK.
- The docs gate warns about history in current-state docs, long cells and lines, notes on the date line, and overlong files. `--shape` lists them for a whole repo; `shape` in `.docs-kit.json` tunes it or turns it off. It never blocks.
- In Claude Code, the same check runs on the text just written to a doc and tells Claude at once.
- `"level": "warn"` on a rule reminds instead of blocking.

### Changed
- **An update replaces what became false instead of appending a note.** The Stop hook, session-start rules, skills and templates all say so. A doc that is still right only gets a new date.
- Doc templates are shorter and no longer overlap: permissions only in ARCHITECTURE, secrets only in SECURITY, no "update when" column in the docs index.
- New repos: `src/**` ⇒ ARCHITECTURE reminds instead of blocking, HANDOFF_LOG keeps one line per session, and EXECUTION_PLAN keeps open tasks only. Existing repos keep their files and rules.
- **The repo is now `ducnm1410/vibe-kit-docs`, and public.** Install with `/plugin marketplace add ducnm1410/vibe-kit-docs`; other agents clone it with plain `git clone`, no GitHub login. The plugin and marketplace are still named `vibe-kit`, so skills stay `/vibe-kit:…`. An install from the old name keeps working while GitHub redirects it; to move over, remove the `vibe-kit` marketplace, add the new name and install again (see `docs/troubleshooting.md`). Links in the README, docs, `plugin.json`, `install.mjs` and the code map's Ask help point at the new name.

## [0.6.2] - 2026-12-20

### Fixed
- **The date check no longer flags yesterday's docs in a session that runs past midnight.** A doc edited and dated before midnight was blocked after midnight because its "Last updated" was no longer today. A date line now passes when it is today or the day the file was last written; a doc written today still has to say today. Projects had patched their own copy of `scripts/docs-gate.mjs` for this, but the Stop hook runs the plugin's gate, so it kept blocking.

### Added
- **`stamp.timeZone` in `.docs-kit.json`** (or the `DOCS_TZ` environment variable) sets which day counts as today, so a CI running in UTC agrees with docs dated in local time, e.g. `Asia/Ho_Chi_Minh`. Without it the machine's local time is used, as before.

## [0.6.1] - 2026-12-05

### Fixed
- **The Stop hook sees docs a script wrote.** It only counted docs changed through Edit/Write, so docs that a script rewrote (run through Bash) looked untouched: the hook blocked while the repo's own docs gate passed, and the only way to quiet it was an empty edit to a doc. Session start now records where the repo stands (HEAD plus a hash of each file already dirty), and at Stop any doc that differs from that point — committed, staged, unstaged or new — counts as updated, however it was written. A doc that was already dirty before the session and left alone still does not count. Docs found this way only satisfy the rules; their date line and links are not checked, so docs a `git pull` or rebase brings in from others (dated before today) never block. Only docs are hashed at session start, so a repo with a lot of dirty build output still starts fast. Code is still judged only from what the session edited, so parallel sessions don't block each other. Sessions started before this change have no baseline and behave as before.

### Changed
- **Doc updates keep the diagrams current, not just the text.** Before, Mermaid diagrams were drawn only at init, so a later update described a new or changed flow in extra paragraphs and left the diagram showing the old flow. Now `docs update`, `docs-kit check`, the Stop hook message, the session-start rules and the `docs-process.md` / CLAUDE.md templates all say the same thing: a changed flow means editing its diagram in place (rename or remove nodes, add steps and edges), and a new main flow gets its own diagram. The full procedure is in `skills/docs/rules/drift-detection.md` §4.1, and the `update` Definition of Done has a matching checkbox.

## [0.6.0] - 2026-11-29

### Added
- **Other coding agents.** `install.mjs` links the four skills into `~/.agents/skills` (Codex, Gemini CLI, Cursor, Copilot CLI, OpenCode, Windsurf/Devin, Qwen Code, Amp, Cline), plus Antigravity, Copilot-in-VS-Code and Kiro folders when those agents are present; `--project`, `--copy`, `--dry-run`, `--uninstall`. With `--hooks` it registers `hooks/agent-hook.mjs` as a session-start hook in Codex, Gemini CLI, Antigravity, Qwen Code, Cursor, Copilot and Windsurf/Devin, each in its own output format. See `docs/other-agents.md`.
- **Ask from the code map with any agent or model.** New engines in `serve.mjs`: Gemini CLI, Qwen Code and Cursor (each in its read-only mode); `--agent-cmd` for any other agent CLI (prompt on stdin, answer on stdout); `--api-base` + `--model` for any OpenAI-compatible API (OpenAI, Gemini, DeepSeek, OpenRouter, Ollama, LM Studio…), with read-only tools the server runs itself and never on secret files.
- `node codemap/query.mjs status`: any agent can check whether the map is current; a map behind HEAD starts its background refresh.

- README overview diagram (`docs/images/vibe-kit-overview.svg`, source `vibe-kit-overview.html`): agent → skills → docs and code map, with the git hooks and session-start hook that keep them current.
- CI for the kit itself (`.github/workflows/test.yml`): `npm test` and `npm run check` on Linux, macOS and Windows.

### Changed
- `code-map` and `diagram` SKILL.md are about a quarter shorter: the blueprint steps, asking / publishing / sharing, and the 52-type guide moved to `references/` (`blueprint.md`, `after-build.md`, `visual-types.md`) and load only when needed.
- The session-start notes live in `hooks/context.mjs`, shared by the Claude Code hook and `agent-hook.mjs`; outside Claude Code they name skills instead of slash commands.

## [0.5.0] - 2026-11-29

### Added
- **The code map keeps itself up to date.** A git post-commit hook (`scripts/hook.mjs install`, run by the skill on every first map and refresh) starts `refresh.mjs --auto` in the background after each commit: re-scan, carry descriptions over, flag what changed, rebuild — no tokens, the commit isn't slowed. The SessionStart hook does the same when the map is behind HEAD (pulls, branch switches, commits before the hook), even in repos without `.docs-kit.json`.
- What only a model can do (new descriptions, flagged entries, flows whose code changed) is kept in `codemap/.cache/pending.json`; SessionStart mentions it, and the next ordinary refresh folds it, and all changes since the last ordinary refresh, into its report and NEXT (`changes.backgroundRuns` in `--json`).
- Refreshes take a lock, so a background run and an ordinary one never reconcile descriptions together; commits landing during a background run make it run once more.
- Off per repo with `git config codemap.auto false` (or `CODEMAP_AUTO=0` once); `hook.mjs uninstall` removes the hook. An existing post-commit hook is kept as `post-commit.local` and runs first.

### Changed
- `build.mjs` records the skill's folder in `codemap/.cache/skill.json` for every map, not only blueprints.
- `describe.mjs` worksheets list a test file's test-case names, and ask for descriptions that name the behaviours checked, not a generic "checks that X works".

## [0.4.0] - 2026-11-28

### Changed
- `code-map` builds **one guided flow per entry point** — every write action, scheduled job, incoming webhook / callback, and the main read path behind each screen — instead of 1–3 flows (about 5–10 for a small app, 20–30 for a large one).

### Added
- `refresh.mjs` flags every flow (architecture.json and custom-flows.json) whose steps pass through an edited, moved or deleted file or route: reported under `flows`, NEXT item `review_flows`, and `flowsToReview` in `.cache/changes.json` / `--json`. Stale flow narration no longer drifts silently.

## [0.3.2] - 2026-11-28

### Changed
- `docs-kit init` / `adopt` now **always** build the code map (or refresh an existing `codemap/` / legacy `floorplan/`) and report its URL and Health findings; it was only a suggestion before and was often skipped. New flag `--no-map`.

## [0.3.1] - 2026-11-28

### Added
- `diagram`: repo-local skin — marker `profile: repo` reads `.diagram-profile.md` committed in the project (`/vibe-kit:diagram-profile save repo` writes it). Keeps a company or client brand inside its own repo, out of other projects and out of the plugin.

## [0.3.0] - 2026-11-28

### Changed
- **Git hook is now pre-push by default** and checks the whole branch against the default branch (`docs-gate.mjs --push-base`), so multi-commit work such as TDD is not blocked commit by commit. `"gitHook": "pre-commit"` restores the per-commit check; `"off"` disables it.
- **Hook lives in the shared `.git/hooks`** (installed by `node scripts/docs-gate.mjs --install-hook`), so it runs in every worktree and stays silent where the gate isn't present yet. `core.hooksPath` is no longer used; old `core.hooksPath=.githooks` installs are migrated automatically. Existing hooks are kept as `<hook>.local` and run first.
- **Date lines in more formats:** `DD/MM/YYYY`, `DD.MM.YYYY`, `YYYY/MM/DD` besides `YYYY-MM-DD`; new `stamp.format` for US-style dates. An unreadable date is a warning, not a silent pass.

### Added
- `docs-gate.mjs --install-hook [pre-push|pre-commit]`, `--uninstall-hook`, `--push-base`.

### Removed
- `templates/githooks/pre-commit` and the `core.hooksPath` setup.

## [0.2.2] - 2026-11-28

### Changed
- Setup asks only one question — approve the file plan. Technical settings use defaults and are listed in the final report: Stop hook `block`, git pre-commit on, CI added only when the repo already uses GitHub Actions (`--ci` / `--no-ci` override).
- `detect.mjs` reports `signals.githubActions` and plans the CI workflow only for repos that already have workflows.

## [0.2.1] - 2026-11-28

### Changed
- docs-kit draws diagrams as Mermaid blocks inside the docs by default (modules in ARCHITECTURE, data flow in SYSTEM_DESIGN, tables in DATA_MODEL) instead of SVG files in `docs/diagrams/`; image diagrams only when asked (`diagram` skill). New flag `--no-diagrams`.

## [0.2.0] - 2026-11-28

### Changed
- Everything is now in English: plugin docs, doc templates, gate and hook messages, skills.
- Docs language is configurable per project via `language` in `.docs-kit.json` (default `en`).
- Stamp line is `Last updated: YYYY-MM-DD`.
- Plugin docs renamed to English file names.

## [0.1.0] - 2026-11-28

### Added
- Plugin `vibe-kit` (install with `/plugin marketplace add ducnm1410/vibe-kit`).
- Skill **docs-kit**: modes `init` · `adopt` · `check` · `install-gate` · `tune`; picks the small / medium / large tier from the repo (`detect.mjs`, recognizes existing docs under other names); a set of 19 Vietnamese doc templates.
- **docs-gate.mjs** gate: code ⇒ docs rules, files that must always change, the last-updated date line, broken links; runs with `--staged` / `--base` / `--files`; skip with a reason via `DOCS_SKIP`. `install-gate.mjs` installs the git pre-commit hook (`core.hooksPath`) and CI.
- Three **hooks**: `SessionStart` reminds the rules, `PostToolUse` records files edited per session, `Stop` blocks once when docs did not follow code (`block` / `warn` / `off` modes).
- Skill **docs**: `init` · `update` · `readme` · `audit` · `refactor`; project rules win over defaults; reads `.docs-kit.json` on update.
- Skill **code-map**: interactive code map in `codemap/`; automatically migrates an old map in `floorplan/` (legacy).
- Skill **diagram**: 50+ static diagram types; skins in `~/.vibe-kit/diagram/profiles/`, still reads the old `.diagram-design` marker (legacy); commands `export-diagram` · `import-*` · `diagram-profile` · `diagram-doctor`.
- Plugin docs in `docs/` (installation, each skill, configuration, gate, hooks, development, troubleshooting); hook and gate tests; `tools/check.mjs`.
