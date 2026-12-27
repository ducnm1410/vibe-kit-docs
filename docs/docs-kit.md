# docs-kit: set up and maintain the doc set

> Last updated: 2026-12-27

`/vibe-kit:docs-kit [mode] [--tier small|medium|large|full] [--lang <code>] [--no-map] [--no-diagrams] [--ci] [--dry-run]`. With no arguments the skill picks the mode itself. Plain language works too ("set up docs", "are the docs out of date?").

## Modes

| Mode | When | Result |
|---|---|---|
| `init` | The repo has no doc set yet | Full doc set for the tier + `.docs-kit.json` + gate |
| `adopt` | The repo already has docs (≥ 5 files in `docs/` or a CLAUDE.md) | Adds only the missing docs and the gate; maps existing docs (even under other names, e.g. `API_ARCHITECTURE.md`) into `.docs-kit.json` |
| `check` | Asking whether docs have drifted | Runs the gate; on failure, fixes the exact doc it points to |
| `page` | The flow docs should be read by people who don't open `.md` files | Builds [one HTML page](#the-page-people-read) from them |
| `install-gate` | Only the gate is needed | Copies `scripts/docs-gate.mjs`, installs the git hook (pre-push by default) in the shared `.git/hooks`, CI if `--ci` |
| `tune` | The gate blocks wrongly or misses things | Adjusts `rules` in `.docs-kit.json`, retests with real files |

## init / adopt: steps

1. **Scan the repo:** `detect.mjs` counts code / test files, finds the backend, DB, background jobs, UI, deploy config, external services, existing docs, then proposes a tier.
2. **Plan:** prints a file table (create / extend / keep) and the features that would get a [flow page](doc-set.md), and **waits for your approval**.
3. **Build the code map** (always, unless `--no-map`): runs `code-map` — or refreshes an existing `codemap/` / legacy `floorplan/` — and opens it. The docs are written from it.
4. **Write the docs** from the templates in `skills/docs-kit/templates/`, filled with real information. Anything that cannot be verified is left as `{{needs input: …}}`, never invented.
5. **Write `.docs-kit.json`** from the real directories, then test each rule with a real file.
6. **Install the gate:** git pre-push hook always (whole-branch check, all worktrees); CI only when the repo already uses GitHub Actions (`--ci` / `--no-ci` override). Stop hook defaults to `block`. None of these are asked — they're listed in the final report with how to change them.
7. **Diagrams**: Mermaid blocks inside the docs (modules in ARCHITECTURE, data flow in SYSTEM_DESIGN, tables in DATA_MODEL). No image files unless you ask; `--no-diagrams` skips them.
8. **Verify and report:** gate passes, no broken links; lists the remaining `{{…}}` spots you need to fill in. The skill **does not commit by itself**.

## Rules the skill always follows

- It never overwrites existing docs; the repo's own rules win over the kit's templates. Long or mixed docs are reported with a proposal, and rewritten only when you say yes.
- Docs are written in English by default. Set `"language"` in `.docs-kit.json` (for example `"vi"`) to write them in another language; if the repo's existing docs already use another language, the skills follow that.
- Each doc holds only its own kind of content; a bigger codebase gets another level of files, not a fuller one ([doc-set.md](doc-set.md)).
- Numbers (route count, table count) are counted with a command before being written.
- Every doc in `docs/` has the line `> Last updated: YYYY-MM-DD`.

## The page people read

`docs/flows/index.html` shows the flow docs as one page: a front page and a side menu of features (grouped by the `##` headings in the flows README, if it has any), search, and for each feature its description, its flow drawn as a diagram, and the steps beside it, with what a person does in color. It is a single file that opens in any browser, on a phone too, without a network.

- **The `.md` files stay the source.** Never edit the page. In Claude Code it is rebuilt each time a flow doc is written, when `.docs-kit.json` has [`flows.page`](configuration.md#flows).
- **Anywhere else** (another agent, an edit by hand, a merge conflict in the page): run `/vibe-kit:docs-kit page`, or `node <plugin>/skills/docs-kit/scripts/build-flows.mjs <repo>`. The gate warns when the page is older than its source.
- **It is committed.** The same source always gives the same bytes, so it changes only when a flow does. Don't want it in git? Add it to `.gitignore`.
- **Only the feature shows.** Anything under a `##` heading in a flow doc is folded; a click opens it.
- **Diagrams:** Mermaid flowcharts are drawn. Other kinds (sequence, state, ER) and syntax it does not know show as text, and the build says so.
- GitHub shows an HTML file as code. Open the local file, or host it where your team can reach it. It holds everything the flow docs say, so treat it like them.

## Examples

```
/vibe-kit:docs-kit init --tier medium
/vibe-kit:docs-kit adopt --ci
/vibe-kit:docs-kit check
/vibe-kit:docs-kit page
/vibe-kit:docs-kit tune   # "the gate blocks me even when I only changed a button color"
```
