# The doc set: what each file is for

> Last updated: 2026-12-26
> The template for every file is in `skills/docs-kit/templates/` (same target path as in the project repo).

## Root level

| File | Answers | Update when | Tier |
|---|---|---|---|
| `README.md` | What it is, install, run, configure | Install / run / environment variables change | all |
| `CLAUDE.md` | Rules for Claude every turn + the 🧭 handoff block between sessions | Every working session (handoff block); when the process changes | all |
| `CHANGELOG.md` | What changed, when | Every visible change | all |
| `.docs-kit.json` | Which doc to update when code in an area changes | A new code directory or a new doc is added | all |
| `CONTRIBUTING.md` | Branches, commits, review, tests, skipping the gate | The workflow changes | medium+ |
| `SECURITY.md` | Reporting vulnerabilities, where secrets live | Secret storage changes | large |
| `.claude/rules/docs-process.md` | Detailed docs process, loaded only when Claude touches docs | The docs process changes | medium+ |

## `docs/`

| File | Answers | Update when | Tier |
|---|---|---|---|
| `README.md` | Index of all docs | A doc is added / removed | medium+ |
| `ARCHITECTURE.md` | **Code** structure: blocks, boundaries, dependencies, permissions, where to change what, rules that always hold, flows that cross blocks | Blocks are added / split / merged; permissions change | medium+ |
| `flows/` | How each feature works **for its users**: what is automatic, what they click, limits, wrong assumptions. One file per flow, plus `index.html`, the [page people read](docs-kit.md#the-page-people-read) | A step, trigger, limit or button changes; a new flow | medium+ |
| `SYSTEM_DESIGN.md` | The system **at runtime**: infrastructure, external services, background jobs, data flows, cache, fault tolerance | Infrastructure, jobs, pipelines or external services change | large (medium if background jobs + backend) |
| `API.md` | Every request the server accepts: parameters, permissions, responses, errors | A route is added / changed / removed | when there is a backend |
| `DATA_MODEL.md` | The **current state** of the data: tables, columns, relations, access rights | Tables / columns change | when there is a DB |
| `DATABASE_CHANGES.md` | DB **history**: each migration, whether it has run, where, who approved | Every new migration | large + a DB |
| `DECISIONS.md` | Why things were chosen; numbered, never deleted | A new decision / reversing a decision | medium+ |
| `RUNBOOK.md` | Deploying, monitoring, common incidents | The deploy process changes; a new incident | medium+ |
| `COMMANDS.md` | Every command, and which ones write real data | A script is added / changed | medium+ |
| `EXECUTION_PLAN.md` | What is still open; a finished row is deleted once the CHANGELOG has it | Work starts / finishes | large |
| `HANDOFF_LOG.md` | One line per past session, newest on top | Every session | large |
| `specs/` | Design for each big piece of work, before coding | Before big work; when reality diverges | large |

## What stays out of each file

One fact has one home. The full table (holds, does not hold, how it grows) is in `skills/docs/rules/doc-types.md`; the skills read it before writing. In short:

- **Current-state docs** (README, ARCHITECTURE, SYSTEM_DESIGN, API, DATA_MODEL, COMMANDS, RUNBOOK) say what is true now: no dates, task ids, or "was X, now Y".
- **What changed** is one line in the CHANGELOG. **Why** is one row in DECISIONS.
- **Permissions** are in ARCHITECTURE only; **secrets** in SECURITY only; **environment variables** in README only.
- **An update replaces** the lines that became false. It does not append.

## How long may a doc be?

As long as the system needs. What stays fixed is the level of detail, so a bigger codebase gets **another level of files**, not a fuller file:

- **Medium:** one ARCHITECTURE, one API.
- **Large:** ARCHITECTURE becomes an overview, plus one file for each module complex enough to need it; API is split by route group.
- **Monorepo:** an overview at the root, a doc set per app.

Split where different people read different parts, not to hit a number. A module, route, permission or limit is never dropped to save space.
The gate marks a file over 500 lines as worth a second look. It never blocks, skips lookup docs (API, DATA_MODEL, COMMANDS), and stays quiet about files in [`shape.longOk`](configuration.md#shape).

## Pairs that get confused

- **flows/ vs ARCHITECTURE**: one is what the user sees and does, in the words on screen; the other is which modules the request passes through. They link to each other.
- **ARCHITECTURE vs SYSTEM_DESIGN**: one is the code structure (blocks, who imports whom), the other is the running system (servers, DB, jobs, schedules). Small projects merge both into ARCHITECTURE.
- **DATA_MODEL vs DATABASE_CHANGES**: one is a snapshot of the current state, the other is the history of changes. The history log matters most when the DB is shared by several apps or there is no test environment.

## Principle for adding files

Add a doc only when, without it, a person (or an AI) would get things wrong. A doc nobody reads drifts from the code and does more harm than having none.

## Diagrams

Diagrams are Mermaid blocks inside the docs above, not separate image files: they render on GitHub and in most editors and are edited like text, so they stay in step with the code. Use the `diagram` skill only when you need a polished picture for slides, a report or a README hero.
