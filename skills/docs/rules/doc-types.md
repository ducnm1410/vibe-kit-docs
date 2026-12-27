# What each doc holds

One fact has one home. Before writing a line, find its home here; if it belongs to another file, write it there and link.
The repo's own rules win over this table, and existing files keep their names (`API_ARCHITECTURE.md` plays the API role).
If the home file does not exist, use the closest one that does (no SECURITY ⇒ secrets go in RUNBOOK; no SYSTEM_DESIGN ⇒ ARCHITECTURE); do not create a file for one fact.
In a repo set up by `docs-kit`, this fixed set also wins over the Diátaxis folders in `docs-folder.md`.

## 1. Current-state docs

They say what is true **now**. No dates, task ids, commits, PR numbers, or "was X, now Y".

| Doc | Answers | Holds | Does not hold → goes to | Size |
|---|---|---|---|---|
| README | What is it, how do I run it | One-line purpose, features, quick start, env vars | Design → ARCHITECTURE; every command → COMMANDS | usually under 150 lines |
| CLAUDE.md | What must the agent know every turn | Hard rules, main commands, handoff, docs map | Explanations → the doc that owns them | ≤ 200 lines |
| docs/README | Which doc do I open | One row per doc: link + the question it answers | Summaries or news about a doc → nowhere | 1 line per doc |
| ARCHITECTURE | How is the code split | Modules, where to change what, boundaries, rules that always hold, permissions, flows that cross modules | What the user sees and clicks → flows/; steps inside one module → that module's doc or the code; servers, jobs → SYSTEM_DESIGN; why → DECISIONS; routes → API | 1 row per module, no steps inside a module |
| flows/ | How does a feature work for its users | One file per flow: a description, a flow diagram and the steps, nothing else ([flows.md](flows.md)) | Modules, function names, permissions → ARCHITECTURE; limits, error messages → API or SYSTEM_DESIGN | one diagram and 3–8 steps per flow |
| SYSTEM_DESIGN | How does it run | Infrastructure, environments, external services, jobs, data flow, failure behaviour | Code structure → ARCHITECTURE; deploy steps → RUNBOOK; secrets → SECURITY | 1 row per component, service and job |
| API | What can I call | Per route: purpose, permission, parameters, result, errors; an example for the hard ones. With an OpenAPI file: a link to it plus the shared conventions | How the handler works → the code; tables → DATA_MODEL | 1 row or small block per route |
| DATA_MODEL | What does the data look like | Tables, columns whose meaning is not obvious, relations, access | Migrations → DATABASE_CHANGES; queries → the code | 1 block per table |
| COMMANDS | What can I run | Per command: purpose, writes real data or not, key flags | Procedures → RUNBOOK | 1 row per command |
| RUNBOOK | How do I deploy or fix it | Deploy, rollback, monitoring, incidents as symptom → check → fix | Past deploys and incident stories → CHANGELOG or nowhere | 1 block per procedure or symptom |
| CONTRIBUTING | How do I send a change | Branch, commit, review, test rules | Setup → README | one page |
| SECURITY | How do I report, where are secrets | Reporting, secret storage, key rotation | Who may do what → ARCHITECTURE | one page |

### Size follows the system, detail does not

There is no maximum length. What stays fixed is how much detail a file carries; a bigger codebase gets another level, not a fuller file.

| Codebase | ARCHITECTURE | API |
|---|---|---|
| Small | A few paragraphs in the README | A route table in the README, if there are routes |
| Medium | One file | One file |
| Large, many modules | An overview, plus one file for each module **complex enough to need it** (`docs/architecture/<module>.md`) | Conventions, plus one file per route group (`docs/api/<group>.md`) |
| Monorepo with several apps | An overview at the root; each app has its own docs | One set per app |

- The overview says which modules exist and how they connect. It grows with the number of modules, never with the lines of code.
- API, DATA_MODEL and COMMANDS are looked things up in, not read through. Long is fine.
- Split where **different people read different parts**. If everyone has to open both halves to understand either, keep one file.

## 2. Logs and plans

They carry dates. Newest first, except numbered decisions. Never rewrite old entries during an update.

| Doc | One entry is | Does not hold |
|---|---|---|
| CHANGELOG | One line: what changed for the user | Measurements, costs, deploy records, test output, how it was built |
| DECISIONS | One row: the decision in a sentence, the reason in a sentence | The debate (link the spec) |
| DATABASE_CHANGES | One row per migration: file, status, what it changes | Current table shape |
| EXECUTION_PLAN | One row per open task | Finished tasks: delete the row once the CHANGELOG has it |
| HANDOFF_LOG | One line per session: date, task, result, where to look | The full handoff block (git history of CLAUDE.md has it) |
| specs/ | One file per big task: problem, goals, design, acceptance | Progress reports |

## 3. Writing and updating

1. **Never drop a module, route, table, permission, limit or failure mode to make a file shorter.** This beats every size mark here and in the gate.
2. **Replace, don't append.** Find the lines the change made false; rewrite or delete them. Add a line only for something new that a reader has to know.
3. **Complete means every item, not every detail.** Every route, table, command, job, and module has its row; each row is short.
4. **Leave out what the code shows at a glance:** function-by-function narration, file lists, copied types.
5. **A table cell is a phrase** (≤ 200 characters). **A line is at most about four sentences** (≤ 500). Longer detail goes below the table, or away.
6. **The date line holds only the date.** No "latest: … · before that: …". A repo without date lines (no `stamp` in `.docs-kit.json`) gets none.
7. **No empty sections.** Delete a heading with nothing to say; never write "N/A" under it.
8. **Long file?** Ask in this order: does a part belong to another doc (move it), does a part only retell the code (delete it, after checking it holds no rule the code hides), do different people read different parts (split it). Three times no ⇒ leave it long and list it in `shape.longOk` in `.docs-kit.json`.
9. **Nothing in the doc became false?** Change nothing but the date line, if the repo has one.

Example, for a route added to `docs/API.md`:

| Wrong | Right |
|---|---|
| `14.03 (T-12): 40 → 41 routes, added /invoices/export because finance asked; before that …` | New row: `GET /invoices/export` · downloads invoices as CSV · needs `billing.read` |

## 4. Check

`node <docs-kit skill>/scripts/docs-gate.mjs --root <repo> --shape --files <doc,doc>` lists long cells and lines, history in current-state docs, notes on the date line, and files worth a second look because of their length (a mark, not a maximum).
It judges form only. Whether a fact is right, and in the right file, is your job: check it against the code and §1.
A date that is itself a fact (an API version, a contract end) stays.
