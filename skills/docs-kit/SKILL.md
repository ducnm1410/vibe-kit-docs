---
name: docs-kit
description: "Bootstraps and enforces a complete documentation set for a project: README, CLAUDE.md with a session-handoff block, CHANGELOG, architecture, system design, API, data model, database change log, user-facing feature flows (docs/flows), decisions, runbook, commands, execution plan, specs — sized to the repo — plus a docs gate (.docs-kit.json mapping code → docs) wired into Claude Code hooks, git pre-commit and CI so docs keep up with code. Use when the user wants to set up / initialize / standardize docs for a project, adopt the kit in an existing repo, install or tune the docs gate, or check whether docs have drifted from recent changes. For editing or auditing individual docs use the sibling skill `docs`; for an interactive codebase map use `code-map`; for static diagrams use `diagram`."
argument-hint: "[init|adopt|check|page|install-gate|tune] [--tier small|medium|large|full] [--lang <code>] [--no-map] [--no-diagrams] [--ci|--no-ci] [--dry-run]"
---

# docs-kit

One command to give a project a **complete doc set** and to keep **docs from falling behind** as the code moves. The kit is four skills in one plugin:

| Skill | Role here |
|---|---|
| `docs-kit` (this one) | Orchestrates: picks a tier, writes the doc set, writes `.docs-kit.json`, installs the gate |
| `docs` | Writes / updates / audits individual docs (CLAUDE.md, README, docs/) — call it for deep content or to split a long CLAUDE.md |
| `code-map` | Interactive code map — always built (or refreshed) by init / adopt; the source of truth for ARCHITECTURE / API |
| `diagram` | Polished static diagrams (HTML/SVG/PNG) — only when the user asks for one |

Scripts (plain `node`, nothing to install): `${CLAUDE_SKILL_DIR}/scripts/detect.mjs` · `install-gate.mjs` · `docs-gate.mjs` · `build-flows.mjs` (draws with the layout engine in the sibling `code-map` skill).
Templates: `${CLAUDE_SKILL_DIR}/templates/`. In an agent other than Claude Code, `${CLAUDE_SKILL_DIR}` means this skill's folder (the one holding this SKILL.md); the git hook and CI gate work the same there, and `node install.mjs --hooks` in the kit gives the agent the session-start reminder. The plugin's automatic hooks live in `hooks/` at the plugin root (SessionStart · PostToolUse · Stop).

## Principles (every mode)

1. **Write from the real code.** Every sentence must be checkable in the repo. If you can't verify something, leave `{{TO FILL: …}}` and list it in the final report — never invent. Templates are scaffolding: delete sections that don't apply; don't leave `{{…}}` where you have the answer.
2. **Never overwrite existing docs.** If a doc exists (even under another name — `detect.mjs` reports `existingAs`), only add the missing sections and keep the repo's voice and structure. The repo's own rules (CLAUDE.md, its docs process) win over the kit's templates. A long doc, or one that mixes kinds of content, is reported with what would move where; it is rewritten only after the user says yes (`/vibe-kit:docs refactor docs`).
3. **Language: English by default.** Use `--lang <code>` or the `language` field of an existing `.docs-kit.json` when given; if the repo's existing docs are clearly in another language, match them and record it in `language`. Templates are English — translate them as you fill them when the language isn't `en`. Code, commands and paths stay verbatim.
4. **Measure, don't copy:** route counts, table counts, file counts — count with a command, then write.
5. **Ask once, only about the file plan.** Show the file plan (table) and wait for a yes — unless the user already said "just do it". Do **not** ask about technical settings; apply these defaults and list them in the report with how to change each:
   - Stop hook: `"hooks": { "stop": "block" }` (it only judges files the session edited, so legacy drift never blocks).
   - Git hook: **pre-push** (`"gitHook": "pre-push"`), checking the whole branch against the default branch — so multi-commit work (TDD) isn't blocked per commit. Installed in the shared `.git/hooks`, so every worktree gets it; any existing hook is kept as `<hook>.local` and still runs. `pre-commit` (stricter) or `off` on request.
   - CI: added only if the repo already has GitHub Actions workflows (`detect.mjs` → `signals.githubActions`); otherwise skipped. `--ci` / `--no-ci` override.
   - Link problems found while writing are fixed, not reported as warnings to the user.
   Never commit or push unless asked.
6. Every doc in `docs/` carries `> Last updated: YYYY-MM-DD` (today), or the equivalent phrase in the configured language (then set `stamp.pattern` to match). Only the date: no notes on that line.
7. **Each doc holds only its own kind of content, briefly.** Read [`../docs/rules/doc-types.md`](../docs/rules/doc-types.md) before writing any doc: what each file holds, what goes elsewhere, how docs grow with the codebase, and "replace, don't append". Pass it to every subagent that writes docs.

## Choose a mode

| Mode | When |
|---|---|
| `init` | The repo has no doc set (no CLAUDE.md, or `docs/` is nearly empty) |
| `adopt` | The repo already has substantial docs — add only what's missing plus the gate, and map existing docs into `.docs-kit.json` |
| `check` | "Are the docs out of date?" — run the gate, report and fix |
| `page` | "Show me the features as a page", "nobody reads the .md files": build the HTML page of the flow docs |
| `install-gate` | Install / update only the gate (script + git hook + CI) |
| `tune` | The gate blocks wrongly or misses things — adjust `rules` in `.docs-kit.json` |

No argument ⇒ run `detect.mjs`: `.docs-kit.json` exists ⇒ `check`; `existingDocs` ≥ 5 or a CLAUDE.md exists ⇒ `adopt`; otherwise ⇒ `init`. State the chosen mode in one line.

## init / adopt

### 1. Detect

`node ${CLAUDE_SKILL_DIR}/scripts/detect.mjs <root>` — suggested tier (small / medium / large), signals (backend, DB, background jobs, frontend, deploy config, external services), file plan, existing docs. The user's `--tier` wins; `full` = large + every template.

| Tier | Files |
|---|---|
| small | README · CLAUDE.md · CHANGELOG · `.docs-kit.json` · gate |
| medium | + docs/README · ARCHITECTURE · flows/ (index, template, one file per flow, the HTML page built from them) · DECISIONS · COMMANDS · RUNBOOK · CONTRIBUTING · `.claude/rules/docs-process.md` · git hook; + API if there's a backend · DATA_MODEL if there's a DB · SYSTEM_DESIGN if there are background jobs + a backend |
| large | + SYSTEM_DESIGN · DATABASE_CHANGES (with a DB) · EXECUTION_PLAN · HANDOFF_LOG · specs/_TEMPLATE · SECURITY |
| any tier | + CI workflow, only when the repo already uses GitHub Actions |

### 2. Plan → ask

A table: file · create / extend / keep · where its content comes from. One line on the tier and why. List the flows you would write (name + the question it answers; which ones: [`../docs/rules/flows.md`](../docs/rules/flows.md) §1) so the user can add or drop some; with more than 8, propose the 5–8 most used first. Wait for approval.

### 3. Build the code map — always (unless `--no-map`)

This step is **not optional**: init and adopt always produce a code map, because it is both what the docs are written from and something the user keeps using afterwards.
- `codemap/` (or a legacy `floorplan/`, which `code-map` migrates) already exists ⇒ refresh it: follow the `code-map` skill's refresh workflow.
- Otherwise ⇒ run the full `code-map` skill workflow now (scan → architecture.json → build → describe every file and route → open). On large repos split the describe step across parallel subagents as that skill says.
- Then use it as the backbone of the docs: `node codemap/query.mjs overview`, `find`, `show` to list modules, routes, tables and external services for ARCHITECTURE / API / SYSTEM_DESIGN / DATA_MODEL.
- `codemap/` stays out of git (it ignores itself). Its Health findings (secrets in code, open tables, public endpoints) go into the final report.
- Skip only with `--no-map` or when the user says so; then read README, manifests, entry points and 1–2 files per area instead.

Also read the README, manifests, entry points and deploy config. Large repo ⇒ split the doc writing across parallel subagents by file (ARCHITECTURE, API, DATA_MODEL…); give each its template, the principles above, `doc-types.md`, the code map, and the relevant source files.

### 4. Write docs from the templates

Templates in `templates/` mirror their destination paths. Their headings are the most a doc needs: delete the ones with nothing to say, and add none that `doc-types.md` gives to another file. Links to docs you did not create are removed. Per file:
- **README** — the first sentence answers "what is it, for whom"; quick start actually runs (commands from the manifest); the env-var table comes from `.env.example` / code reading `process.env`.
- **CLAUDE.md** — ≤ 200 lines; fill the handoff block with the first session (today: "docs bootstrapped with vibe-kit"); real commands; keep only the docs-map rows for files you created. Existing CLAUDE.md ⇒ add only the missing sections (handoff block, docs workflow, docs map) — don't rewrite it.
- **ARCHITECTURE** — real modules (real folders), boundaries visible in imports, permissions visible in code, where to change what, rules that always hold, only the flows that cross modules. Many modules ⇒ an overview plus files for the complex ones (`doc-types.md`, "Size follows the system").
- **flows/** — one file per approved flow, following [`../docs/rules/flows.md`](../docs/rules/flows.md): from the user's side, words copied from the screens, triggers read in the code; only the feature: a description, a flowchart and 3–8 steps. Copy `_TEMPLATE.md` into the repo too (translated). Then build the page (mode `page`).
- **API** — every route, one table row each (the code map lists them; otherwise grep the framework's route definitions); a block with an example only where parameters or errors need explaining. Check the row count against the code, but write no route totals: they go stale. The repo has an OpenAPI file ⇒ link it and write only the conventions.
- **DATA_MODEL / DATABASE_CHANGES** — from migration / schema files; one ledger row per migration, status "unknown whether applied" when you can't verify.
- **SYSTEM_DESIGN / RUNBOOK** — from deploy config, cron, CI workflows, clients of external services.
- **COMMANDS** — every script in the manifest; the "Writes?" column comes from the script's code (writes to a DB / calls a write API ⇒ yes).
- **DECISIONS** — decisions visible in the code (DB, framework, principles stated in comments); one sentence each for decision and reason; mark "inferred from code" when there's no explicit source.
- **CHANGELOG** — one "docs bootstrapped" entry; with git history you may summarise 5–10 milestones, one line each, under `## [Before this changelog]`.

### 5. `.docs-kit.json` — the mapping

From `templates/docs-kit.json`, written for the repo's REAL folders (never leave template globs that match nothing):
- `language`: `en` unless decided otherwise in principle 3.
- `code`: every folder with code that runs. `ignore`: tests, fixtures, generated files.
- `rules`: each code area ⇒ the doc it must update. At least: routes ⇒ API · migrations ⇒ DATA_MODEL/DATABASE_CHANGES · deploy/cron ⇒ SYSTEM_DESIGN/RUNBOOK · scripts/manifest ⇒ COMMANDS · core modules ⇒ ARCHITECTURE. Pure UI areas (shared components, styles) usually need NO rule. A broad rule (all of `src/**` ⇒ ARCHITECTURE) gets `"level": "warn"`: it reminds without blocking, because most such changes leave the doc true and a block only breeds filler. Precise rules (routes, migrations, deploy, scripts) block.
- `flows`: `{ "dir": "docs/flows", "page": "docs/flows/index.html", "entry": [...] }`. `page` is the HTML page people read (the hooks rebuild it when a flow doc changes; leave it out for no page). `entry` globs match where a feature starts (screens, routes, jobs, webhooks), not helpers or shared components. Plus one `flow-<name>` rule per flow file, `"level": "warn"`, its `code` limited to the files that hold that flow's steps, triggers and limits. The Claude Code hooks read both: they ask when a flow's code changed or a new entry point has no flow, and ask for a recap to the user after a flow doc is written. `adopt`: add the field and rules without touching the others. Delete the field in a small repo without flow docs.
- `always`: `["CHANGELOG.md"]` (drop it if the repo keeps no changelog).
- `stamp.pattern` matches the date line the repo actually uses (an existing different line ⇒ write a regex for it).
- `handoff`: where the handoff lives (e.g. `CLAUDE.md (handoff block)`).
- Quick check: `node ${CLAUDE_SKILL_DIR}/scripts/docs-gate.mjs --root <root> --files <one code file per area>` must name the right doc.

### 6. Install the gate

`node ${CLAUDE_SKILL_DIR}/scripts/install-gate.mjs <root> [--ci] [--hook pre-push|pre-commit|off]` — copies `scripts/docs-gate.mjs` and installs the git hook through it (`node scripts/docs-gate.mjs --install-hook`): written into the shared `.git/hooks` (all worktrees; silent in a worktree/branch that doesn't have the gate yet), keeping any existing hook as `<hook>.local`. It does **not** use `core.hooksPath`; an old vibe-kit `core.hooksPath=.githooks` install is migrated automatically. A repo whose `core.hooksPath` belongs to another manager (husky, lefthook) ⇒ the installer refuses; add `node scripts/docs-gate.mjs --push-base` to their pre-push hook instead. Pass `--ci` only when the plan includes `.github/workflows/docs-gate.yml`.

The Claude Code hooks ship with the plugin — nothing to install per repo: session start ⇒ rules reminder; Claude edits a file ⇒ recorded (docs a script rewrites count too: they're compared with git as it stood at session start); Claude tries to end its turn with docs lagging ⇒ blocked once with the list of docs to update. Disable or soften: `"hooks": { "stop": "off" | "warn" }`.

### 7. Diagrams — Mermaid by default

Draw diagrams as **Mermaid blocks inside the docs** (a `flowchart` of the modules in ARCHITECTURE, a data-flow `flowchart` in SYSTEM_DESIGN, an `erDiagram` in DATA_MODEL, a `sequenceDiagram` only for a flow that is hard to follow in text). They are plain text, render on GitHub and in most editors, and get updated like any other line, so they stay correct.
- Keep each diagram small (≈ 5–15 nodes) and built from real names in the code.
- Do **not** create `docs/diagrams/` or SVG/PNG files unless the user asks for a polished diagram (for slides, a report, a README hero) — then use the `diagram` skill. Image files don't update with the code and drift.
- `--no-diagrams` ⇒ skip diagrams entirely.
- **They are kept up, not only drawn once.** `check`, the Stop hook and `docs update` all apply the same rule: a change to a flow edits its diagram in place, and a new main flow gets a new one (`docs` skill, `rules/drift-detection.md` §4.1). Write that rule into the repo's `.claude/rules/docs-process.md` (the template has it).

### 8. Verify and report

1. `node scripts/docs-gate.mjs --files <every file you created>` — no broken links, and no shape warnings (history in a current-state doc, overlong cells / lines, notes on the date line). Fix them; explain any you keep. A file marked as long is only a reason to look again (`doc-types.md` §3).
2. `grep -rn "{{" README.md CLAUDE.md docs/ CONTRIBUTING.md SECURITY.md` — every remaining `{{…}}` is something the user really has to supply.
3. Report: the code map URL (and its high-severity Health items) · file table (created / extended / skipped) · tier · language · defaults applied (Stop hook `block`, git pre-push hook on, CI on/off and why — each with the one-line way to change it) · number of routes / tables / modules documented · the `{{TO FILL}}` items · where the gate is installed · how to turn it off. Suggest a commit (don't commit).

## check

`node scripts/docs-gate.mjs` (installed repo) or `node ${CLAUDE_SKILL_DIR}/scripts/docs-gate.mjs --root <root>`; for a branch: `--base origin/main`. On failure, for each item read the code diff, find the lines in the named doc that it made false, and replace or delete them; add a line only for something new a reader has to know, never a note about the change (`doc-types.md` §3). If nothing there became false, change only its date line (if the repo has one). Include the Mermaid diagrams: change the flow in the diagram, not just in a new paragraph, and add a diagram for a new main flow (`docs` skill, `rules/drift-detection.md` §4.1). Update the CHANGELOG and the date line, and rerun until it passes. The gate only catches *forgotten* updates; if you suspect docs are *wrong*, suggest `/vibe-kit:docs audit`; if they have grown long and mixed (`--shape` lists them), suggest `/vibe-kit:docs refactor docs`.

## page

`node ${CLAUDE_SKILL_DIR}/scripts/build-flows.mjs <root>` builds one HTML page from the flow docs: a front page of features, search, and each feature's description, drawn flow and steps (anything under a `##` is folded), in one file that opens in any browser without a network. Give the user its path and offer to open it.
- `flows.page` missing in `.docs-kit.json` ⇒ add `"page": "docs/flows/index.html"`, so the hooks keep it current, and refresh the repo's gate (`install-gate`): an older copy does not know the page.
- The page is committed with the docs. The same source always gives the same page; `--check` exits 1 when it is behind.
- `a diagram is shown as text` ⇒ the page draws flowcharts only: fix the syntax, or redraw it as a flowchart if that loses nothing.
- No flow docs yet ⇒ say so and offer to write the first ones (`docs` skill, `rules/flows.md`).

## tune

Read the failure the user complains about. False block (change needs no docs) ⇒ narrow `code`, add `ignore`, or set `"level": "warn"` on that rule. A shape warning that is wrong for this repo ⇒ `shape` (`logs`, `ignore`, limits; see `docs/configuration.md` of the plugin). `"level"` and `shape` need the current gate script: run `install-gate`. Miss ⇒ add a rule. Prove it with `docs-gate.mjs --files <example>`. Record the change in the CHANGELOG (`Changed`).

## Pitfalls

- A glob that matches nothing makes a rule silently dead. After writing the config, test every rule with a real file.
- Git hooks are per clone: each fresh clone runs `node scripts/docs-gate.mjs --install-hook` once (the CONTRIBUTING template says so). CI, when present, catches clones that skipped it.
- Date lines: the gate reads `YYYY-MM-DD`, `DD/MM/YYYY`, `DD.MM.YYYY`, `YYYY/MM/DD`. Point `stamp.pattern` at the repo's own wording (e.g. `"cập nhật (\\d{1,2}/\\d{1,2}/\\d{4})"`); set `stamp.format` to `MM/DD/YYYY` for US-style dates. Never disable the stamp check just because of the format.
- Parallel Claude sessions in one repo: the Stop hook only judges code that session edited (logged per `session_id`), so sessions don't block each other. Docs are also read from git (changes since the session began), so a doc another session updates in the meantime can satisfy this one; the pre-push gate still checks the whole branch.
- `DOCS_SKIP` is a deliberate escape hatch — always with a specific reason.
