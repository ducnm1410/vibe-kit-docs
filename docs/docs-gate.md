# The docs gate: `docs-gate.mjs`

> Last updated: 2026-12-26
> One Node file, no libraries to install. It lives at `skills/docs-kit/scripts/docs-gate.mjs` in the plugin; `install-gate` copies it to each repo's `scripts/docs-gate.mjs` so the git hook and CI can run without the plugin.

## What it checks

| # | Check | Fails when | Level |
|---|---|---|---|
| 1 | `rules` | A code file matching a rule's `code` changed, but none of the rule's `docs` files changed | blocks |
| 2 | `always` | Some code file changed but an `always` file (e.g. CHANGELOG) did not | blocks |
| 3 | `stamp` | A just-edited doc has a last-updated line with a date other than today and other than the day the file was last written (so a session past midnight keeps yesterday's dates) | blocks |
| 4 | links | A relative link in a just-edited `.md` points to a file that does not exist | warns |
| 5 | shape | A just-edited doc puts history in a current-state doc, a paragraph in a table cell, notes on the date line, or is long enough to look at again | warns |
| 6 | page | A flow doc changed but the [HTML page](docs-kit.md#the-page-people-read) (`flows.page`) was not rebuilt | warns |

A rule with `"level": "warn"` reminds instead of blocking.

The gate does **not** know whether the docs are right or wrong; it only catches forgotten updates. To catch content drift, run `/vibe-kit:docs audit` periodically (you can schedule it with `/schedule`).

## How to call it

```bash
node scripts/docs-gate.mjs                    # uncommitted changes (modified + staged + new files)
node scripts/docs-gate.mjs --staged           # only files that were git added (pre-commit hook)
node scripts/docs-gate.mjs --push-base        # the whole branch vs the default branch (pre-push hook)
node scripts/docs-gate.mjs --base origin/main # every change on the branch vs main (used by CI)
node scripts/docs-gate.mjs --files a.ts,b.md  # a given list (to test rules)
node scripts/docs-gate.mjs --files-from list.txt
node scripts/docs-gate.mjs --json             # result as JSON
node scripts/docs-gate.mjs --shape            # check 5 over every doc (or --files a.md); needs no config, exits 0
node scripts/docs-gate.mjs --root ../other-repo
```

Output is in English: `docs-gate: passed` on success, `docs-gate: N place(s) where docs did not follow code` on failure.

**Exit codes:** `0` passed · `1` failed · `2` could not run (not a git repo, no `.docs-kit.json`, broken config).

## Skipping with a reason

```bash
DOCS_SKIP="only changed a button color" git commit -m "style: …"
```

Use it for changes that really do not affect behavior. The reason is printed to the log, so make it specific. Using `DOCS_SKIP` often is a sign the rules are too broad: run `/vibe-kit:docs-kit tune`.

## Shape: short docs, each with its own content

| Finding | Default limit | Applies to |
|---|---|---|
| Dates, commit hashes, or counts like `40 → 41` | none allowed | current-state docs |
| Notes after the date on the date line | 80 characters, no second date | all docs |
| Long table cell | 200 characters | all docs |
| Long line | 500 characters | all docs |
| Long file: look again | 500 lines | current-state docs, except lookup docs (API, DATA_MODEL, COMMANDS) |

The file length is a mark, not a maximum: move what another doc owns, cut what only retells the code, and if the rest belongs there, keep it and add the file to `shape.longOk`.

Logs and plans (CHANGELOG, DECISIONS, HANDOFF, DATABASE_CHANGES, plans, specs, ADRs) and agent files (CLAUDE.md, AGENTS.md) may carry dates. Code blocks, Mermaid, and link targets are not judged.
The check looks at form, not wording, so it works in any language; it can mistake a value for a date. Tune it with [`shape`](configuration.md#fields). To clean up docs that already fail, run `/vibe-kit:docs refactor docs`.

## Git hook

```bash
node scripts/docs-gate.mjs --install-hook              # pre-push (default, or "gitHook" in .docs-kit.json)
node scripts/docs-gate.mjs --install-hook pre-commit   # stricter: every commit must carry its docs
node scripts/docs-gate.mjs --uninstall-hook
```

- **pre-push (default)** checks the whole branch against the default branch (`--push-base`: merge-base with `origin/HEAD`; on the default branch itself, the commits not yet pushed). Multi-commit work — e.g. TDD, where tests and code land before the docs — is fine as long as the docs are on the branch by the time you push. This matches "docs ship with the PR".
- **pre-commit** checks each commit (`--staged`). Use it only if every commit must be self-contained.
- The hook is written into the repo's **shared** `.git/hooks`, so it runs in every worktree. In a worktree or branch that doesn't have `scripts/docs-gate.mjs` + `.docs-kit.json` yet, it does nothing.
- An existing hook is kept as `pre-push.local` / `pre-commit.local` and runs first. `core.hooksPath` is not used; an old vibe-kit install that set `core.hooksPath=.githooks` is migrated automatically.
- If another manager owns `core.hooksPath` (husky, lefthook…), the installer refuses and tells you to add `node scripts/docs-gate.mjs --push-base` to that manager's pre-push hook.
- Hooks are per clone: each new clone runs `--install-hook` once. CI (below) catches clones that didn't.

## CI

`docs-kit` adds this workflow automatically only when the repo already has GitHub Actions workflows; otherwise it's skipped (no new CI is introduced). Add it later with `install-gate --ci`.

`.github/workflows/docs-gate.yml` runs when a PR is opened and on pushes to `main`: it fetches full history and compares against the PR base (or the commit before the push). To change the main branch, edit `branches` in the file.
