---
name: docs
description: >
  Writes, updates, audits, and refactors project docs: CLAUDE.md, AGENTS.md,
  .claude/rules/, README.md, and docs/ trees. Modes init, update, readme,
  audit, refactor, flow. Also writes and answers from docs/flows: how a feature
  works for its users ("how does X work again", "write the flow for X"). Use for "write/update the docs", "docs drift", "audit the
  docs", "write a README", "init claude", when a long CLAUDE.md / AGENTS.md
  needs splitting or pruning, or when docs are too long or mix content. Follows the repo's own doc conventions.
argument-hint: '[init|update|readme|audit|refactor|flow <feature>] [--auto|--dry-run] [--nested <dir>|--pattern <glob>]'
---

# Documentation

Author, audit, and maintain project documentation across every surface that matters: the **agent hot path** (`CLAUDE.md`, `AGENTS.md`, `.claude/rules/`), the **human entry point** (`README.md`), and the **narrative tier** (`docs/`).
This is the single home for "make our docs good" work — bootstrapping a new project, refreshing docs after a sprint, writing a README that converts readers into users, or auditing the whole estate for drift.

> **This `SKILL.md` is a thin index.** Detailed authoring rules live in
> `rules/*.md` and load on demand. Worked examples are in
> `references/*.md`. Literal scaffolding skeletons are in `templates/*.md`.
> Do not preload everything — load only what the current phase asks for.

---

## Mode Detection

Parse `$ARGUMENTS` (first token) and route to one of six modes. Invoke as `/vibe-kit:docs <mode>`.
A second token of `--auto` is a cross-cutting modifier (see below).

| Mode      | Default | Trigger                                                                                |
| --------- | ------- | -------------------------------------------------------------------------------------- |
| `init`    |         | "init", "bootstrap", "scaffold", or `$ARGUMENTS == "init"` (no existing CLAUDE.md).    |
| `update`  | **yes** | Default when a `CLAUDE.md` already exists. "update", "sync", "refresh", "drift".       |
| `readme`  |         | "readme", "write a README", "audit the README", or `$ARGUMENTS == "readme"`.          |
| `audit`   |         | "audit", "review the docs", "doc health check", or `$ARGUMENTS == "audit"`.            |
| `refactor`|         | "refactor CLAUDE.md", "split / shrink / prune my CLAUDE.md or AGENTS.md", or `$ARGUMENTS == "refactor"`. With `docs [path]` ("slim / clean up the docs", "docs are messy"): the `docs/` tree instead. |
| `flow`    |         | "write the flow for X", "how does X work (again)", "I forgot how X works". Follow [`flows.md`](./rules/flows.md): §4 to answer, §2–3 and §5 to write. |

**`--auto` modifier** — append to any mode token to enable the non-interactive guardrails.
Typically passed by a hook or another skill as `Skill("vibe-kit:docs", "update --auto")`.
When `--auto` is present, also load [`auto-update-loop.md`](./rules/auto-update-loop.md) before executing the mode's phases.

Disambiguation rule when no mode token is passed:

1. If `./CLAUDE.md` does not exist → `init`.
2. Else if `./README.md` does not exist and the user mentioned "README" → `readme`.
3. Else → `update`.

State the detected mode in one line before continuing:

```
Mode: update
Target: this repo
```

---

## Shared Foundations (every mode loads these)

Regardless of mode, every run is governed by four rule files.
Load them once on first need; do not reload them per phase.

| File                                    | What it gives you                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [`rules/doc-types.md`](./rules/doc-types.md) | **What each doc holds, what it does not, how long it may be, and how to update it: replace, don't append.** |
| [`rules/content-routing.md`](./rules/content-routing.md) | The Content Routing Rubric — which surface owns which kind of content, and why.                |
| [`rules/placement-resolver.md`](./rules/placement-resolver.md) | The innermost-wins algorithm for picking the *specific* file (root vs nested CLAUDE.md, `.claude/rules/` with `paths:`, etc.). |
| [`rules/writing-style.md`](./rules/writing-style.md) | Google + Microsoft style highlights, plain-language rules, and the agent-readable docs pattern. |

Then add the rule files specific to the mode:

| Mode     | Additional rules to load                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------- |
| `init`   | [`claude-md.md`](./rules/claude-md.md), [`readme.md`](./rules/readme.md), [`docs-folder.md`](./rules/docs-folder.md)       |
| `update` | [`drift-detection.md`](./rules/drift-detection.md), [`claude-md.md`](./rules/claude-md.md), [`refactor.md`](./rules/refactor.md) §1–2 |
| `readme` | [`readme.md`](./rules/readme.md)                                                                                          |
| `audit`  | All of the above, plus [`maintenance.md`](./rules/maintenance.md) for CI lint stack guidance and [`refactor.md`](./rules/refactor.md) §1–2. |
| `refactor` | [`refactor.md`](./rules/refactor.md), [`claude-md.md`](./rules/claude-md.md)                                            |
| `flow`   | [`flows.md`](./rules/flows.md)                                                                                            |

When invoked from a non-interactive caller (a hook or another skill) — passed as `--auto` — also load [`auto-update-loop.md`](./rules/auto-update-loop.md).
That rule adds four non-negotiable gates (hot-path budget, recurrence threshold ≥ 2, removed-rules ledger, optional ablation) plus the JSON run-summary contract the caller logs.

---

## Mode: `init` — bootstrap docs from scratch

Use when a project has no Claude configuration and (optionally) no documentation.
Produces a tiered setup sized to the project's complexity.

### Phases

1. **Detect existing config.** Check for `CLAUDE.md`, `.claude/`, `AGENTS.md`,
   `README.md`, `docs/`. If any exist, ask via `AskUserQuestion`:
   **Overwrite** / **Merge missing** / **Skip / Abort**.
2. **Triage complexity.** Count source files, directories, monorepo
   packages, CI/CD presence. See [`references/archetypes.md`](./references/archetypes.md)
   for the small / medium / large thresholds and the per-tier file matrix.
3. **Detect tech stack.** Package manager (pnpm / npm / yarn / bun / poetry /
   cargo / go.mod), test framework, linters, monorepo signal (`nx.json`,
   `turbo.json`, `pnpm-workspace.yaml`).
4. **Scaffold the tier's files.** Use `templates/claude-md.md`,
   `templates/readme.md`, and the `docs/*` templates listed in
   [`rules/docs-folder.md`](./rules/docs-folder.md).
5. **Wire `.gitignore`.** Add `.claude/settings.local.json` idempotently.
6. **Summarize.** Print a table of created files with line counts and
   audience.

### Hard rules during `init`

- **Route by kind, not by file pattern.** Rules go to `CLAUDE.md` /
  `.claude/rules/`; narrative goes to `docs/`; marketing goes to `README.md`.
  See [`rules/content-routing.md`](./rules/content-routing.md).
- **CLAUDE.md ≤ 200 lines.** Anthropic's own threshold — beyond it,
  adherence drops measurably.
- **README first viewport must answer** *what is this, does it solve my
  problem, can I trust it?* See [`rules/readme.md`](./rules/readme.md) for the
  above-the-fold checklist.
- **Avoid accidental duplication** between `CLAUDE.md`, `README.md`, and
  `docs/`. Pick one owner; link from the others (deliberate, gated
  duplication the project declares is allowed — see Project rules win).
- **Prefer `/vibe-kit:docs-kit`** when the user wants the whole doc set plus a
  drift gate and hooks bootstrapped; `init` here only scaffolds files.

---

## Mode: `update` — sync docs with the codebase

Use after work has landed on a branch.
Detects drift, applies targeted fixes, and pushes new rules to the innermost-ancestor destination so the hot path does not bloat over time.

### Argument parsing

| Argument          | Default | Effect                                                                                       |
| ----------------- | ------- | -------------------------------------------------------------------------------------------- |
| `branch`          | **yes** | Compare current branch vs the default branch. Default for `update`.                          |
| `recent [N]`      |         | Diff the last N commits (default 10).                                                        |
| `paths <glob>`    |         | Limit the diff to `<glob>`. The Placement Resolver still decides destinations.               |
| `nested <dir>`    |         | Route all updates for changes under `<dir>` to `<dir>/CLAUDE.md` (scaffold if missing).      |
| `pattern <glob>`  |         | Discovery-driven — scan files matching `<glob>` for shared structure, emit one rule.         |
| `holistic`        |         | Trace each affected area's execution path end to end before drafting docs updates.           |
| `dry-run`         |         | Preview only. Print proposed changes; do not write.                                          |
| `all`             |         | Full audit against the current codebase (no diff). Equivalent to `audit` mode for sync only. |

### Phases

0. **Project rules + mapping.** Read the repo's own CLAUDE.md / docs process
   first (Project rules win). If `.docs-kit.json` exists (owned by
   `vibe-kit:docs-kit`), load it: its code-glob → docs mapping decides which docs
   must change for each changed file; treat a mapped doc left untouched as a
   P0 finding. Without it, fall back to area classification.
1. **Detect changes** (see `rules/drift-detection.md` §1 for `git diff`
   commands and the area-classification table).
2. **Read current docs** — every `CLAUDE.md`, `.claude/rules/*.md`,
   `docs/**/*.md`, `AGENTS.md`. Build a map of what's documented today.
2b. **Contradictions and deletions.** Run `refactor.md` Pass A (ask the user
   to resolve contradictions before rewriting) and Pass B (table of
   redundant / vague / obvious / default / outdated lines; delete only after OK).
3. **Drift analysis.** Run deterministic checks first (dead paths,
   removed commands, broken `@imports`); then semantic checks (architecture
   claims, style claims, stale gotchas). See [`rules/drift-detection.md`](./rules/drift-detection.md).
4. **Holistic analysis** (if `holistic` was passed) — see
   [`rules/drift-detection.md`](./rules/drift-detection.md) §4.
5. **Generate updates.** Each proposed change is classified by content
   kind, routed via [`content-routing.md`](./rules/content-routing.md), and
   placed via [`placement-resolver.md`](./rules/placement-resolver.md).
   Priority tiers: P0 stale fixes apply immediately; P1 new patterns ask
   for confirmation; P2 polish skips unless requested.
   **Replace, don't append:** edit or delete the lines the change made
   false; add a line only for something new a reader has to know. No dates,
   ids, or "was X, now Y" in a current-state doc ([`doc-types.md`](./rules/doc-types.md) §3).
   **Flows are drawn, not only described:** when a change adds or alters a
   flow, module boundary, data path or table, edit the existing Mermaid
   diagram in that doc in place, or add one for a new main flow
   ([`drift-detection.md`](./rules/drift-detection.md) §4.1).
   **Flow docs:** when the repo has `docs/flows/`, a change to a step,
   trigger, limit or button also updates that flow's file ([`flows.md`](./rules/flows.md) §5).
6. **Apply (or dry-run report).**
7. **Summarize.** Per-file table of changes plus a list of areas
   intentionally skipped because Claude can infer them.

### Sub-modes inside `update`

- `update nested <dir>` — see [`rules/placement-resolver.md`](./rules/placement-resolver.md) §4.
- `update pattern <glob>` — see [`rules/placement-resolver.md`](./rules/placement-resolver.md) §5.

---

## Mode: `refactor` — split and prune a bloated CLAUDE.md / AGENTS.md

Use when an instruction file is too long or noisy. Full procedure: [`rules/refactor.md`](./rules/refactor.md).

1. **Find contradictions** — list conflicts, ask the user to resolve them before touching anything.
2. **Extract essentials** — what applies to every task stays in the root.
3. **Group the rest** by topic (3–8 files).
4. **Place** each group: path-scoped → `.claude/rules/<topic>.md` **with `paths:` frontmatter**; global-but-long → `.claude/rules/<topic>.md` without `paths:` or `docs/`; narrative → `docs/`.
   Never a bare `.claude/<topic>.md`: Claude Code auto-loads only `CLAUDE.md` and `.claude/rules/`, so such a file is never read.
5. **Flag for deletion** — table of redundant / vague / obvious / default-behaviour / outdated lines; delete after the user's OK.
6. **Verify** — links, `paths:` globs, nothing lost, project-declared conventions intact. `--dry-run` previews only.

**`refactor docs [path]`** slims a `docs/` tree that has grown long or mixed: a keep / fix / move / delete table, checked against the current code, for the user to approve, then one doc at a time. Procedure: [`rules/refactor.md`](./rules/refactor.md) §6.

---

## Mode: `readme` — write or audit a README

Use when the README is the asset under work.
Two sub-modes detected from context:

- **No README exists or user says "write a README"** → scaffold mode.
- **README exists and user says "audit / review / improve"** → audit mode.

### Scaffold sub-mode

1. Detect tech stack and project type (library / app / monorepo root /
   CLI tool).
2. Render `templates/readme.md` with the structure from the standard-readme
   spec — see [`rules/readme.md`](./rules/readme.md) for the mandatory section
   order and the badge selection rules.
3. Apply the **above-the-fold checklist** before declaring done — the
   first viewport must carry name, one-line tagline, hero visual or
   demo, primary CTA badges, and one install line.

### Audit sub-mode

1. Read the README.
2. Run the README audit rubric in [`rules/readme.md`](./rules/readme.md) §4.
   Score each item PASS / WARN / FAIL with one line of evidence.
3. End with a prioritized **Top 3 fixes** list — biggest reader-time
   wins first.

---

## Mode: `audit` — comprehensive documentation health check

Read-only by default.
Produces a structured report covering every doc surface.

### Phases

1. **Inventory.** List every documentation file across the repo.
2. **Per-surface audits**:
   - `CLAUDE.md` and `.claude/rules/` — see [`rules/claude-md.md`](./rules/claude-md.md) §5.
   - `README.md` and any per-package READMEs — see [`rules/readme.md`](./rules/readme.md) §4.
   - `docs/` tree — see [`rules/docs-folder.md`](./rules/docs-folder.md) §7, and check each doc against [`rules/doc-types.md`](./rules/doc-types.md): content that belongs elsewhere, missing items, size. Run its §4 command; when many docs fail, recommend `refactor docs`.
2b. **Contradictions and deletion candidates** — `refactor.md` Pass A and B, reported only (read-only).
3. **Drift checks** — full set from [`rules/drift-detection.md`](./rules/drift-detection.md) §3 (dead paths, removed commands, broken `@imports`, hot-path leakage).
4. **CI lint coverage** — see [`rules/maintenance.md`](./rules/maintenance.md) for the recommended `markdownlint` / Vale / alex / lychee stack.
5. **Sibling-skill recommendations.** Suggest `/vibe-kit:code-map` to refresh the
   codebase map when it is missing or older than the code it describes, and
   `/vibe-kit:diagram` for each major flow (request path, pipeline, data flow)
   documented in prose only. If no `.docs-kit.json` / drift gate exists, suggest `/vibe-kit:docs-kit`.
6. **Prioritized report.** P0 (stale / wrong) → P1 (missing high-value content) → P2 (polish).

If the user asks to apply fixes, route to `update` mode with the audit findings as the input.

---

## Definition of Done

Each mode has a closing gate. Treat any unchecked item as a defect.

### `init`

- [ ] Tier picked and the per-tier files matrix matches the output.
- [ ] `CLAUDE.md` ≤ 200 lines.
- [ ] `README.md` first viewport (~600 px) carries name, tagline, hero,
      primary badges, install line.
- [ ] `docs/` tree (medium / large only) has `README.md`, `architecture.md`,
      `contributing.md`, and (large only) per-package nested folders.
- [ ] `.gitignore` contains `.claude/settings.local.json`.
- [ ] No content is duplicated across `CLAUDE.md`, `README.md`, and `docs/`.

### `update`

- [ ] Every P0 drift item from `drift-detection.md` §3 either fixed or
      explicitly skipped with reason.
- [ ] Every new rule placed via `placement-resolver.md` — no pattern-scoped
      rule landed in root `CLAUDE.md`.
- [ ] Every `@import` added resolves to a real file.
- [ ] No content moved into `docs/` while a duplicate remains in
      `CLAUDE.md` (or vice versa).
- [ ] Every Mermaid diagram in a touched doc matches the code; a changed
      flow is changed in its diagram, a new main flow has one
      (`drift-detection.md` §4.1).
- [ ] Nothing was added that belongs in another doc, and no note about the
      change sits in a current-state doc (`doc-types.md` §4 command is clean
      for the lines you wrote).
- [ ] Summary table delivered, with a row per diagram edited or added.

### `flow`

- [ ] Every step says who and when; labels, triggers and limits were read in the code.
- [ ] Index row and `flow-<name>` rule exist (when the repo has `.docs-kit.json`).
- [ ] The user was told how the flow works, and where their own description differed from the code.

### `readme`

- [ ] All mandatory standard-readme sections present in correct order.
- [ ] Above-the-fold checklist passes.
- [ ] Badge count between 0 and 10, and every badge represents signal
      (build / version / license / coverage / security / contributors),
      not noise (stars / forks / "made with love").
- [ ] Every relative link resolves.

### `refactor`

- [ ] Contradictions resolved by the user (or listed as open).
- [ ] Split-out rule files live in `.claude/rules/` (with `paths:` when scoped), never bare `.claude/<topic>.md`.
- [ ] Deletions approved; links, `@imports`, and `paths:` globs verified.
- [ ] `refactor docs`: every route, table, command, and job **in the code** is in
      the new doc (counts match); every kept fact was checked in the code; what
      the code cannot confirm is listed for the user.

### `audit`

- [ ] Every file in the inventory has a row in the report (PASS / WARN /
      FAIL or N/A).
- [ ] Top 3 fixes list at the end, ordered by reader-time impact.
- [ ] No file mutations — `audit` is read-only.

---

## Core Principles

0. **Project rules win.** If the repo's own CLAUDE.md or docs process defines
   conventions — dated handoff blocks, a `Last updated: YYYY-MM-DD` stamp, a
   deliberate one-file overview that repeats routes, a CHANGELOG or decisions
   log, a docs gate script — follow them over this skill's defaults. Read them
   before judging anything as drift, bloat, or duplication; extend them, never
   fight them. Run the project's own docs gate if it has one.
0b. **Language: English by default.** If the repo's `.docs-kit.json` sets
   `language`, write in that language; if the repo's existing docs already use
   another language, match them. Keep code, commands, paths, and identifiers verbatim.
1. **Right surface, right cost.** `CLAUDE.md` is auto-loaded — every
   line is a recurring token cost. `README.md` is read once by humans
   evaluating the project. `docs/` is loaded on demand. Route by these
   costs, not by what feels natural to write.
2. **Innermost-wins.** Nested `CLAUDE.md` files load only when the agent
   is in that subtree. A rule about `packages/foo/**` placed in
   `packages/foo/CLAUDE.md` costs zero tokens for someone in
   `packages/bar/`. The same rule in root costs everyone, every turn.
3. **Be prescriptive, not descriptive.** Tell the agent what to do; do
   not explain concepts. Decision tables and numbered lists beat prose.
4. **Each document serves exactly one Diátaxis quadrant.** Tutorial *or*
   how-to *or* reference *or* explanation. If a doc serves two, split it.
5. **No accidental duplication.** Pick one owner per fact; link from the
   others, because duplicates drift. Duplication the project declares
   deliberately is fine when a gate or script checks it stays in sync.
6. **Test the docs by removal.** "Would removing this cause Claude or a
   reader to make a mistake?" If no, delete it.

---

## Anti-patterns (one-liner — full list in `rules/` per surface)

- `CLAUDE.md` over 200 lines (Anthropic's own threshold — adherence drops).
- Pattern-scoped rule placed in root `CLAUDE.md` instead of `.claude/rules/`
  with `paths:`.
- README wall-of-badges (>10 badges); TOC for a 60-line README.
- `docs/` files unreferenced from anywhere (orphans).
- Same fact written in `CLAUDE.md` *and* `docs/` with no declared owner or
  sync gate — one will drift.
- Split-out rules written to bare `.claude/<topic>.md` (never auto-loaded).
- Narrative paragraphs ("we picked X because Y, the system grew as Z…") in
  `CLAUDE.md` instead of `docs/`.
- Marketing prose ("blazingly fast," "simply," "easily") with no benchmark.
- README API reference dump — move to `docs/`.
- Backslash paths anywhere.
- Undated-by-design claims that rot ("after August 2025…", "currently",
  "new in v2") in evergreen docs. Not an anti-pattern: dated stamps
  (`Last updated: YYYY-MM-DD`), changelog, decision-log, and handoff entries —
  those are supposed to carry dates.

---

## Cross-tool note: AGENTS.md

[`agents.md`](https://agents.md/) is the cross-tool open spec read by
Codex CLI, Cursor, Aider, Devin, GitHub Copilot, Gemini CLI, and others.
Claude Code reads `CLAUDE.md`, not `AGENTS.md` directly.

Two interop options:

- **Symlink** — `ln -s CLAUDE.md AGENTS.md` (simplest; one source of truth).
- **`@import`** — keep both files but have `CLAUDE.md` start with `@AGENTS.md` and put shared content in `AGENTS.md`.

For mixed-tool teams, prefer the symlink.
For Claude-Code-first teams with cross-tool readers as secondary, prefer the `@import`.
See [`rules/claude-md.md`](./rules/claude-md.md) §6 for the trade-offs.
