---
paths:
  - "docs/**"
  - "*.md"
  - ".docs-kit.json"
---

# Docs process (details of "Workflow for every change" in CLAUDE.md)

## Docs ship with code

- The "what changed ⇒ which doc to update" table is `.docs-kit.json` → `rules`. Adding a new code directory ⇒ add a rule for it in the same commit.
- After editing, sweep every other place that mentions what you changed: `grep -rn "<keyword>" docs *.md` — every hit must be consistent.
- Docs describe the CURRENT STATE. Work not yet done goes in `docs/EXECUTION_PLAN.md` / `docs/specs/`.
- Numbers (route count, table count, file count) are re-measured, not copied.
- Diagrams change with the flow. A new step, branch, module, job, table or external call in a flow ⇒ edit that flow's Mermaid diagram in place (rename / delete nodes that no longer exist). A new main flow with ≥ 3 steps ⇒ add a diagram under its section. Never describe a new flow in text beside a diagram that still shows the old one. Keep each diagram ≈ 5–15 nodes; split rather than grow.
- Every doc has a `> Last updated: YYYY-MM-DD` line; when you change the content, update that line (the gate checks it).

## CHANGELOG

Keep a Changelog. One line per entry: `- **[task id]** Description — main file. (commit)`. DB change ⇒ a `Migration` entry + file name.

## Handoff

- The new session's ▶ block REPLACES the old block in CLAUDE.md; the old block is copied verbatim to the top of `docs/HANDOFF_LOG.md` (below `LOG:BEGIN`).
- Max 2 ▶ blocks, each ≤ 8 lines. State unfinished work clearly: which file, where it stopped, next step.

## Gate

`node scripts/docs-gate.mjs` runs at: the Claude Code Stop hook (vibe-kit plugin) · git pre-push, checking the whole branch (installed in the shared `.git/hooks` by `node scripts/docs-gate.mjs --install-hook`; every clone runs that once) · CI (`.github/workflows/docs-gate.yml`, if present).
A change that needs no docs (color tweak, typo fix) ⇒ `DOCS_SKIP="<reason>"`; the reason must be specific.
