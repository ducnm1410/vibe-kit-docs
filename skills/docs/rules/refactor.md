# Refactor — split and prune bloated agent files and docs

Used by `refactor` mode, and by the contradiction and deletion passes inside `update` and `audit`.
§1–5 cover the agent files (CLAUDE.md / AGENTS.md); §6 covers `docs/`.
Goal: progressive disclosure. The root file keeps only what applies to every task; the rest moves to files that load only when relevant.

## 1. Pass A — Find contradictions (always first)

Read every instruction file: `CLAUDE.md`, `AGENTS.md`, `.claude/rules/*.md`, nested `CLAUDE.md`.
Look for conflicting style rules, workflow steps, tool preferences, and mutually exclusive patterns.

For each conflict, show:

```markdown
**Instruction A:** "<quote>" (file:line)
**Instruction B:** "<quote>" (file:line)
**Question:** Which wins, or should both be conditional?
```

Ask the user to resolve **before restructuring or rewriting**. Never pick a winner silently.
In `audit` (read-only) just report them. In `--auto` runs, skip restructuring and log the contradiction instead.

## 2. Pass B — Flag for deletion

| Criterion          | Example                                   | Why delete                  |
| ------------------ | ----------------------------------------- | --------------------------- |
| Redundant          | "Use TypeScript" in a `.ts` project       | Agent can already see it    |
| Too vague          | "Write clean code"                        | Not actionable              |
| Overly obvious     | "Don't introduce bugs"                    | Wastes context              |
| Default behaviour  | "Use descriptive variable names"          | Standard practice           |
| Outdated           | Names a removed API, file, or command     | Misleads (verify in code)   |

Output a table, then wait for the user's OK before deleting:

```markdown
| Instruction | File:line | Reason |
| ----------- | --------- | ------ |
```

Do **not** flag as "outdated" an entry that is meant to be dated: handoff blocks, changelog entries, decision-log rows, `Last updated` stamps.
Do not flag project-declared rules (see "Project rules win" in `SKILL.md`).

## 3. Pass C — Extract the essentials (root file)

Keep in root only what applies to ~100% of tasks: one-line project description, non-default package manager, non-standard commands, critical overrides, universal rules.
Target: root ≤ 200 lines (shorter is better). If the project's own CLAUDE.md declares a bigger root deliberately, follow it.

## 4. Pass D — Group and place the rest

Group remaining instructions by topic (testing, code style, git workflow, architecture, security, …), 3–8 files, one topic each, self-contained, actionable only.

**Where split-out files go:**

| Rule is…                              | Destination                                              |
| ------------------------------------- | -------------------------------------------------------- |
| Tied to files / dirs (a code area)    | `.claude/rules/<topic>.md` **with `paths:` frontmatter** |
| Truly global but long                 | `.claude/rules/<topic>.md` without `paths:` (loads at start) or `docs/<topic>.md` linked from root |
| Narrative / explanation               | `docs/` (see `content-routing.md`)                       |

Never write split-out rules to a bare `.claude/<topic>.md`: Claude Code only auto-loads `CLAUDE.md` and `.claude/rules/*.md`, so a bare file is dead weight unless something links it.

Example:

```markdown
---
paths:
  - "src/api/**"
---

# API conventions
- ...
```

Use the YAML-sequence-of-quoted-globs form (see `placement-resolver.md` §6 for known `paths:` pitfalls).

## 5. Pass E — Verify

- [ ] Contradictions resolved (or listed as open questions).
- [ ] Root file contains only essentials; every moved instruction has exactly one new home.
- [ ] Every `paths:` glob matches at least one real file.
- [ ] Every link and `@import` resolves.
- [ ] Nothing lost except what the user approved for deletion.
- [ ] Project-declared conventions (dated blocks, stamps, indexes mapping to moved files) still intact and their gate, if any, still passes.

## 6. `refactor docs [path]` — slim an overgrown `docs/` tree

Goal: each doc holds only its own kind of content ([`doc-types.md`](./doc-types.md)), complete, short, and **true to the code as it is now**. The code is the source of truth, not the old doc. True facts survive; history, repetition, and narration go.

1. **Measure.** Run the command in `doc-types.md` §4 without `--files` for the whole repo, or with the given path. Propose an order, worst current-state docs first, and work on **one doc at a time**. Work on a branch or a clean tree, so every cut can be undone.
2. **List the facts from the code first.** Before cutting, write down (in the scratchpad) what the doc must contain:
   - Take routes, tables, commands, jobs, and environment variables **from the code** (route definitions, migrations / schema, manifest, cron config; `codemap/query.mjs` helps), with their count.
   - Add the permissions, limits, failure modes, and warnings the old doc mentions, each checked in the code (file and line).
   - Compare the two: in the code but not in the doc ⇒ add; in the doc but not in the code ⇒ remove; different ⇒ the code wins.
   - What the code cannot confirm (console settings, quotas, who to contact) ⇒ keep it and list it for the user. Never guess.
3. **Sort every block** and show the table, then **wait for the user's OK**:

   | Block (lines) | Verdict | Where / why |
   |---|---|---|
   | Route table (40–210) | keep, shorten cells | |
   | "Why we changed the queue" (212–230) | move | DECISIONS |
   | "14.03: 40 → 41 routes" (12) | delete | already in the CHANGELOG |
   | "Token lasts 7 days" (55) | fix | the code says 1 day (`auth.ts:20`) |
   | `POST /refunds` (missing) | add | `billing.routes.ts:88` |

   - **Keep:** confirmed in the code, and belongs here.
   - **Fix / add:** the code says otherwise, or has something the doc lacks. Cite the file and line.
   - **Move:** true, but another doc owns it. If that doc already says it, delete it here and link.
   - **Delete:** history already in the CHANGELOG or git, repetition, narration of code. A reason, warning, or incident lesson found **only** here is never deleted silently: move it (DECISIONS, RUNBOOK) in one sentence.
4. **Rewrite** the doc from the kept blocks. "Was X, now Y" becomes "Y". A paragraph in a cell becomes a phrase, with the detail below the table when it is needed.
5. **Logs** (CHANGELOG, DECISIONS, HANDOFF_LOG): do not rewrite old entries. If the file is too large to use, offer to move entries older than the current quarter, unchanged, to `docs/archive/<name>-<period>.md`; new entries follow the short form.
6. **Verify against the code.** Recount routes, tables, commands, and jobs in the code and in the new doc: the numbers match, or the report says why. Every path and command named in the doc exists. Tick off the list from step 2, run the `--shape` check, the link check, and the repo's own docs gate (some gates look for specific phrases or stamps: read them first). Report lines before → after, what moved where, what was deleted, what was wrong and is now fixed, and what the code could not confirm.
