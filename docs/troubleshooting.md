# Troubleshooting

> Last updated: 2026-12-20

| Symptom | Common cause | Fix |
|---|---|---|
| `/plugin marketplace add` says the repo was not found | A typo in the name, or no network to GitHub | Use `ducnm1410/vibe-kit-docs`; check that https://github.com/ducnm1410/vibe-kit-docs opens |
| Installed from the old name `ducnm1410/vibe-kit` | The repo was renamed to `vibe-kit-docs`; GitHub redirects the old name only until another repo takes it | `/plugin marketplace remove vibe-kit`, `/plugin marketplace add ducnm1410/vibe-kit-docs`, `/plugin install vibe-kit@vibe-kit`; in a clone: `git remote set-url origin https://github.com/ducnm1410/vibe-kit-docs.git` |
| Typing `/vibe-kit:` shows no skills | Installed in a different Claude Code profile | Install again in the profile you use ([installation.md](installation.md#multiple-claude-code-profiles)) |
| Hooks don't run | No new session was opened after installing, or the repo has no `.docs-kit.json` | Open a new session; run `/vibe-kit:docs-kit init` or `adopt` |
| The Stop hook keeps blocking | A rule is too broad (e.g. every UI file demands an ARCHITECTURE update) | `/vibe-kit:docs-kit tune`; temporarily `"hooks": {"stop": "warn"}` |
| The Stop hook still blocks after a script (not Edit/Write) updated the docs | That Claude Code profile runs a vibe-kit older than 0.6.1; each profile (`CLAUDE_CONFIG_DIR`) has its own install | In that profile: `/plugin marketplace update vibe-kit`, then `/plugin update vibe-kit@vibe-kit`, and open a new session ([installation.md](installation.md#multiple-claude-code-profiles)) |
| The Stop hook asks to re-date docs you dated yesterday, after midnight | A vibe-kit older than 0.6.2 | Update the plugin; since 0.6.2 a date equal to the day the file was last written passes |
| The Stop hook doesn't block even though docs were forgotten | A glob in `rules` doesn't match the real file | `node scripts/docs-gate.mjs --files <file just changed>`; fix the glob |
| `docs-gate: no .docs-kit.json found` (exit 2) | The repo doesn't use the kit yet | `docs-kit init` / `adopt` |
| `docs-gate: last-updated line says …` | A doc was edited but the `Last updated` line wasn't | Set that line to today |
| A commit is blocked when only a color changed | A purely visual change | `DOCS_SKIP="changed button color" git commit …`, or add `ignore` for that area |
| A teammate's push isn't blocked | Git hooks are per clone | They run `node scripts/docs-gate.mjs --install-hook` once; CI still catches it |
| The code map won't open | Port 4378 is busy, or the machine can't reach 127.0.0.1 | `node codemap/serve.mjs` to see the real port; on a remote machine, run it on your own machine |
| The Ask box on the map says the CLI is missing | `claude` isn't on PATH | Install the Claude Code CLI, or open with `--claude <path>` |
| Diagrams lose Vietnamese diacritics | The font lacks the glyphs | Use a fallback font chain that includes Be Vietnam Pro (see [diagram.md](diagram.md#vietnamese)) |
| `export-diagram` fails | Python 3 or the export library is missing | `/vibe-kit:diagram-doctor` |
| `.docs-kit.json is invalid — skipping the docs gate` | JSON syntax error (often a missing `\\` in a regex) | Fix the JSON; inside a JSON string, `\d` must be written `\\d` |
| Every TDD commit is blocked | The repo uses `"gitHook": "pre-commit"` | Switch to `"pre-push"` (default) and rerun `node scripts/docs-gate.mjs --install-hook`: only the whole branch is checked, at push time |
| No hook runs in a worktree | Old install used `core.hooksPath=.githooks`, which only exists on branches that have it | Rerun `node scripts/docs-gate.mjs --install-hook` — it unsets that and installs into the shared `.git/hooks` |
| `can't read the date "…"` warning | The date line uses an unusual format | Set `stamp.pattern` to capture the date and `stamp.format` (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`) |
| Installer says `core.hooksPath is ".husky"` | Another hook manager owns git hooks | Add `node scripts/docs-gate.mjs --push-base` to that manager's pre-push hook |
