# Refactor — split and prune a bloated CLAUDE.md / AGENTS.md

Used by `refactor` mode, and by the contradiction and deletion passes inside `update` and `audit`.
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
