# The docs gate: `docs-gate.mjs`

> Last updated: 2026-11-28
> One Node file, no libraries to install. It lives at `skills/docs-kit/scripts/docs-gate.mjs` in the plugin; `install-gate` copies it to each repo's `scripts/docs-gate.mjs` so the git hook and CI can run without the plugin.

## What it checks

| # | Check | Fails when | Level |
|---|---|---|---|
| 1 | `rules` | A code file matching a rule's `code` changed, but none of the rule's `docs` files changed | blocks |
| 2 | `always` | Some code file changed but an `always` file (e.g. CHANGELOG) did not | blocks |
| 3 | `stamp` | A just-edited doc has a last-updated line with a date other than today | blocks |
| 4 | links | A relative link in a just-edited `.md` points to a file that does not exist | warns |

The gate does **not** know whether the docs are right or wrong; it only catches forgotten updates. To catch content drift, run `/vibe-kit:docs audit` periodically (you can schedule it with `/schedule`).

## How to call it

```bash
node scripts/docs-gate.mjs                    # uncommitted changes (modified + staged + new files)
node scripts/docs-gate.mjs --staged           # only files that were git added (used by pre-commit)
node scripts/docs-gate.mjs --base origin/main # every change on the branch vs main (used by CI)
node scripts/docs-gate.mjs --files a.ts,b.md  # a given list (to test rules)
node scripts/docs-gate.mjs --files-from list.txt
node scripts/docs-gate.mjs --json             # result as JSON
node scripts/docs-gate.mjs --root ../other-repo
```

Output is in English: `docs-gate: passed` on success, `docs-gate: N place(s) where docs did not follow code` on failure.

**Exit codes:** `0` passed · `1` failed · `2` could not run (not a git repo, no `.docs-kit.json`, broken config).

## Skipping with a reason

```bash
DOCS_SKIP="only changed a button color" git commit -m "style: …"
```

Use it for changes that really do not affect behavior. The reason is printed to the log, so make it specific. Using `DOCS_SKIP` often is a sign the rules are too broad: run `/vibe-kit:docs-kit tune`.

## Git pre-commit

`install-gate` copies `.githooks/pre-commit` and runs `git config core.hooksPath .githooks`. This is **per-machine local** config: a new clone has to run it again. If the repo already uses husky / lefthook / another hook path, the installer does not overwrite it; it tells you to add the line `node scripts/docs-gate.mjs --staged` to the existing hook.

## CI

`docs-kit` adds this workflow automatically only when the repo already has GitHub Actions workflows; otherwise it's skipped (no new CI is introduced). Add it later with `install-gate --ci`.

`.github/workflows/docs-gate.yml` runs when a PR is opened and on pushes to `main`: it fetches full history and compares against the PR base (or the commit before the push). To change the main branch, edit `branches` in the file.
