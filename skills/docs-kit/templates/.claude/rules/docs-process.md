---
paths:
  - "docs/**"
  - "*.md"
  - ".docs-kit.json"
---

# Docs process (details of "Workflow for every change" in CLAUDE.md)

## One fact, one home

| Content | Goes in |
|---|---|
| What it is, install, run, environment variables | README |
| How a feature works for its users: description, flow diagram, steps | `docs/flows/<name>.md` |
| Modules, boundaries, permissions, the modules a main flow passes through | ARCHITECTURE |
| Servers, environments, external services, jobs, data flow | SYSTEM_DESIGN |
| Requests: permission, parameters, result, errors | API |
| Tables, columns, relations, access | DATA_MODEL |
| Commands and whether they write real data | COMMANDS |
| Deploy, rollback, monitoring, incident fixes | RUNBOOK |
| Secrets, reporting a vulnerability | SECURITY |
| What changed (one line each) | CHANGELOG; migrations also in DATABASE_CHANGES |
| Why it was chosen | DECISIONS |
| Work not done yet | EXECUTION_PLAN, `docs/specs/` |

Content that belongs to another file goes there; link to it.

<!-- Delete any row whose doc file you did not create for this project. -->

## Updating a doc

- `.docs-kit.json` → `rules` says which doc follows which code. New code directory ⇒ add a rule in the same commit.
- **Replace, don't append.** Rewrite or delete the lines the change made false. Add a line only for something new a reader has to know.
- **Current-state docs carry no history:** no dates, task ids, commits, or "was X, now Y". That is for the CHANGELOG and DECISIONS.
- **Complete before short.** Never drop a module, route, permission, limit or failure mode to save space. Every one has its row; a table cell is a phrase (≤ 200 characters), a line ≤ 500.
- The `> Last updated: YYYY-MM-DD` line holds only the date. Nothing in the doc became false ⇒ change only that date.
- `grep -rn "<keyword>" docs *.md` for other places that mention what you changed. Numbers are re-measured, not copied.
- Changed flow ⇒ edit its Mermaid diagram in place. New main flow with ≥ 3 steps ⇒ add a diagram. Keep each ≈ 5–15 nodes; split rather than grow.

## Flow docs (`docs/flows/`)

- One file per feature with several steps and AI, a background job, an approval or several states. Not for plain create / read / update / delete.
- Written from the user's side, in the words on screen, checked against the code. Only the feature: a description, a Mermaid flowchart and 3–8 steps, a person's steps starting in bold. No lists of limits, error messages, permissions or file names.
- New flow ⇒ copy `_TEMPLATE.md`, add a row to `docs/flows/README.md` and a `flow-<name>` rule (`"level": "warn"`) to `.docs-kit.json`.
- `docs/flows/index.html` is the page people read. It is rebuilt from the `.md` files; never edit it. Merge conflict in it ⇒ take either side and rebuild (`/vibe-kit:docs-kit page`).
- After writing or changing one, tell the user how the flow works now.
- Asked how a feature works ⇒ read its file, check it against the code, answer, fix the file if it is wrong.

## Logs

- **CHANGELOG:** `- Description of the change for the user. (task id)`. No measurements, costs, deploy records or test output. DB change ⇒ a `Migration` entry with the file name.
- **Handoff:** the new session's ▶ block REPLACES the old one in CLAUDE.md (max 2 blocks, ≤ 8 lines each: which file, where it stopped, next step). The old one becomes one line at the top of `docs/HANDOFF_LOG.md`.
- **EXECUTION_PLAN:** open tasks only; delete a finished row once the CHANGELOG has it.

## Gate

`node scripts/docs-gate.mjs` runs at the Claude Code Stop hook (vibe-kit plugin), at git pre-push for the whole branch (each clone runs `node scripts/docs-gate.mjs --install-hook` once), and in CI (`.github/workflows/docs-gate.yml`, if present).
It blocks forgotten docs and only warns about long lines or misplaced history; `--shape` lists those for every doc.
A change that needs no docs (color tweak, typo fix) ⇒ `DOCS_SKIP="<reason>"`; the reason must be specific.
