# The doc set: what each file is for

> Last updated: 2026-11-28
> The template for every file is in `skills/docs-kit/templates/` (same target path as in the project repo).

## Root level

| File | Answers | Update when | Tier |
|---|---|---|---|
| `README.md` | What it is, install, run, configure | Install / run / environment variables change | all |
| `CLAUDE.md` | Rules for Claude every turn + the 🧭 handoff block between sessions | Every working session (handoff block); when the process changes | all |
| `CHANGELOG.md` | What changed, when | Every visible change | all |
| `.docs-kit.json` | Which doc to update when code in an area changes | A new code directory or a new doc is added | all |
| `CONTRIBUTING.md` | Branches, commits, review, tests, skipping the gate | The workflow changes | medium+ |
| `SECURITY.md` | Reporting vulnerabilities, where secrets live, permissions | Secret storage / permissions change | large |
| `.claude/rules/docs-process.md` | Detailed docs process, loaded only when Claude touches docs | The docs process changes | medium+ |

## `docs/`

| File | Answers | Update when | Tier |
|---|---|---|---|
| `README.md` | Index of all docs | A doc is added / removed | medium+ |
| `ARCHITECTURE.md` | **Code** structure: blocks, boundaries, dependencies, permissions, main flows | Blocks are added / split / merged; permissions change | medium+ |
| `SYSTEM_DESIGN.md` | The system **at runtime**: infrastructure, external services, background jobs, data flows, cache, fault tolerance | Infrastructure, jobs, pipelines or external services change | large (medium if background jobs + backend) |
| `API.md` | Every request the server accepts: parameters, permissions, responses, errors | A route is added / changed / removed | when there is a backend |
| `DATA_MODEL.md` | The **current state** of the data: tables, columns, relations, access rights | Tables / columns change | when there is a DB |
| `DATABASE_CHANGES.md` | DB **history**: each migration, whether it has run, where, who approved | Every new migration | large + a DB |
| `DECISIONS.md` | Why things were chosen; numbered, never deleted | A new decision / reversing a decision | medium+ |
| `RUNBOOK.md` | Deploying, monitoring, common incidents | The deploy process changes; a new incident | medium+ |
| `COMMANDS.md` | Every command, and which ones write real data | A script is added / changed | medium+ |
| `EXECUTION_PLAN.md` | What is in progress and how far; tick ☑ only after acceptance | Work starts / finishes | large |
| `HANDOFF_LOG.md` | Old handoff blocks, newest on top | Every session (copy the old block from CLAUDE.md) | large |
| `specs/` | Design for each big piece of work, before coding | Before big work; when reality diverges | large |

## Two pairs that get confused

- **ARCHITECTURE vs SYSTEM_DESIGN**: one is the code structure (blocks, who imports whom), the other is the running system (servers, DB, jobs, schedules). Small projects merge both into ARCHITECTURE.
- **DATA_MODEL vs DATABASE_CHANGES**: one is a snapshot of the current state, the other is the history of changes. The history log matters most when the DB is shared by several apps or there is no test environment.

## Principle for adding files

Add a doc only when, without it, a person (or an AI) would get things wrong. A doc nobody reads drifts from the code and does more harm than having none.

## Diagrams

Diagrams are Mermaid blocks inside the docs above, not separate image files: they render on GitHub and in most editors and are edited like text, so they stay in step with the code. Use the `diagram` skill only when you need a polished picture for slides, a report or a README hero.
