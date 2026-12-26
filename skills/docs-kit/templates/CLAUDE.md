# {{PROJECT_NAME}} — working rules

> {{ONE_LINE_DESCRIPTION}} · Repo: {{REPO}} · Production: {{PRODUCTION_URL or "none yet"}}
> This file loads on EVERY turn ⇒ keep only what applies to all work (≤ 200 lines). Area-specific rules live in `.claude/rules/` (auto-loaded when the matching files are touched).

## 🧭 Session handoff — read first

> **Latest session:** {{YYYY-MM-DD}} — {{what was just done, 1 line}} · history: [docs/HANDOFF_LOG.md](docs/HANDOFF_LOG.md)
> Block rule: max 2 ▶ blocks, each ≤ 8 lines; a new session REPLACES the old block and leaves one line about it at the top of docs/HANDOFF_LOG.md.
>
> ### ▶ {{dd.mm}} — {{task name}} ({{status: uncommitted / pushed / deployed}})
> · Done: {{…}}
> · In progress: {{which file, where it stopped, why}}
> · **Next:** {{the specific next step}}
>
> ### Standing state
> · {{Which branch push = deploy? Deploy blackout hours? Shared environments?}}
> · {{How to install deps, run dev, required environment variables}}

## Workflow for every change (mandatory — details: [.claude/rules/docs-process.md](.claude/rules/docs-process.md))

1. **Docs ship with the code (by the time you push).** The "what changed ⇒ which doc to update" table lives in `.docs-kit.json`; the gate `node scripts/docs-gate.mjs` checks it at the end of each turn, at push and in CI.
   Each doc holds only its own kind of content, states what is true now, and stays short: **replace** the lines the change made false, never append a note about the change. A changed flow is changed in its Mermaid diagram too.
   How a feature works for its users is in `docs/flows/<name>.md`: write one for a new feature with several steps, update it when a step, trigger, limit or button changes, then tell the user the steps.
2. **CHANGELOG**: one line per user-visible change (Keep a Changelog). DB structure change ⇒ a `Migration` entry with the file name.
3. **Big work gets a spec** in `docs/specs/` + a row in `docs/EXECUTION_PLAN.md`; if reality drifts from the spec ⇒ fix the spec FIRST, then code.
4. **Gate before ticking done:** `{{lint command}}` · `{{test command}}` · `node scripts/docs-gate.mjs` · re-read `git diff` · run the task's exact acceptance command and paste the result into the commit message.
5. **Leave a trail:** update the 🧭 block above (replace, don't insert), EXECUTION_PLAN, CHANGELOG.
6. **New decision / reversing an old one** ⇒ add a row to [docs/DECISIONS.md](docs/DECISIONS.md); don't reopen settled decisions without a new reason.

## Commands

```bash
{{install deps command}}
{{run dev command}}
{{test command}}
{{build command}}
node scripts/docs-gate.mjs     # docs gate — must pass before committing
```

Full list + which commands WRITE real data: [docs/COMMANDS.md](docs/COMMANDS.md).

## Docs map

| Need to know | Read |
|---|---|
| How a feature works: what is automatic, what the user clicks | [docs/flows/](docs/flows/README.md) |
| Which blocks exist, where the boundaries are | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| How the system runs (infrastructure, jobs, data flow) | [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) |
| Which requests the server accepts | [docs/API.md](docs/API.md) |
| What shape the data has / what changed in the DB | [docs/DATA_MODEL.md](docs/DATA_MODEL.md) · [docs/DATABASE_CHANGES.md](docs/DATABASE_CHANGES.md) |
| Deployment, incidents | [docs/RUNBOOK.md](docs/RUNBOOK.md) |
| Why it was chosen this way | [docs/DECISIONS.md](docs/DECISIONS.md) |

<!-- Delete any row whose doc file you did not create for this project. -->
