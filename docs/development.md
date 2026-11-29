# Development and releasing

> Last updated: 2026-11-28

## Structure

| Path | What it is |
|---|---|
| `.claude-plugin/plugin.json` | Plugin name, version, description |
| `.claude-plugin/marketplace.json` | Lets it be installed with `/plugin marketplace add ducnm1410/vibe-kit` |
| `hooks/hooks.json` + `hooks/*.mjs` | The three hooks (see [hooks.md](hooks.md)) |
| `commands/*.md` | `/vibe-kit:<name>` commands that go with the `diagram` skill |
| `skills/<name>/SKILL.md` | Each skill; the folder name must match `name:` |
| `skills/docs-kit/scripts/` | `detect` · `install-gate` · `docs-gate` (+ tests) |
| `skills/docs-kit/templates/` | Doc set templates, at their target paths |
| `skills/code-map/tests/` | code-map tests |
| `tests/` | Hook tests |
| `tools/check.mjs` | Self-check before release |
| `.upstream-licenses/` + `THIRD_PARTY_NOTICES.md` | Original licenses that must be kept |

## Running the checks

```bash
npm test          # docs gate + hook + code-map tests
npm run check     # manifest · skill names · links · no leftover upstream branding
```

CI runs the same two commands on every push to `main` and every pull request, on Linux, macOS and Windows (`.github/workflows/test.yml`).

Both must pass before bumping the version. No `npm install` is needed because the repo has no dependencies.

## Trying it locally before release

```
/plugin marketplace add ~/Desktop/vibe-kit
/plugin install vibe-kit@vibe-kit
```

Open a new session in a test repo, run `/vibe-kit:docs-kit init`, edit a code file, and see whether the Stop hook blocks correctly.

## Releasing

1. Edit code / docs, then update [CHANGELOG.md](../CHANGELOG.md).
2. Bump `version` in **both** `.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`: bug fix ⇒ bump the last number; new feature ⇒ bump the middle number; incompatible change in usage ⇒ bump the first number.
3. `npm test && npm run check`.
4. Commit, tag `vX.Y.Z`, push. Other machines run `/plugin marketplace update vibe-kit`.

## Adding a skill

1. `skills/<name>/SKILL.md` with `name: <name>` and a `description` that says clearly **when to use it and when not to** (so it does not compete with other skills in the kit).
2. Add a row to the table in [README.md](../README.md) and a page in `docs/`.
3. `npm run check`.

## Code provenance

Some skills are derived from MIT open-source code. When editing, leave `THIRD_PARTY_NOTICES.md` and `.upstream-licenses/` intact: that is a condition of the original licenses.
