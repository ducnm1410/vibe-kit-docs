# Changelog

All notable changes to vibe-kit. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning: [SemVer](https://semver.org/).

## [0.2.2] - 2026-11-28

### Changed
- Setup asks only one question — approve the file plan. Technical settings use defaults and are listed in the final report: Stop hook `block`, git pre-commit on, CI added only when the repo already uses GitHub Actions (`--ci` / `--no-ci` override).
- `detect.mjs` reports `signals.githubActions` and plans the CI workflow only for repos that already have workflows.

## [0.2.1] - 2026-11-28

### Changed
- docs-kit draws diagrams as Mermaid blocks inside the docs by default (modules in ARCHITECTURE, data flow in SYSTEM_DESIGN, tables in DATA_MODEL) instead of SVG files in `docs/diagrams/`; image diagrams only when asked (`diagram` skill). New flag `--no-diagrams`.

## [0.2.0] - 2026-11-28

### Changed
- Everything is now in English: plugin docs, doc templates, gate and hook messages, skills.
- Docs language is configurable per project via `language` in `.docs-kit.json` (default `en`).
- Stamp line is `Last updated: YYYY-MM-DD`.
- Plugin docs renamed to English file names.

## [0.1.0] - 2026-11-28

### Added
- Plugin `vibe-kit` (install with `/plugin marketplace add ducnm1410/vibe-kit`).
- Skill **docs-kit**: modes `init` · `adopt` · `check` · `install-gate` · `tune`; picks the small / medium / large tier from the repo (`detect.mjs`, recognizes existing docs under other names); a set of 19 Vietnamese doc templates.
- **docs-gate.mjs** gate: code ⇒ docs rules, files that must always change, the last-updated date line, broken links; runs with `--staged` / `--base` / `--files`; skip with a reason via `DOCS_SKIP`. `install-gate.mjs` installs the git pre-commit hook (`core.hooksPath`) and CI.
- Three **hooks**: `SessionStart` reminds the rules, `PostToolUse` records files edited per session, `Stop` blocks once when docs did not follow code (`block` / `warn` / `off` modes).
- Skill **docs**: `init` · `update` · `readme` · `audit` · `refactor`; project rules win over defaults; reads `.docs-kit.json` on update.
- Skill **code-map**: interactive code map in `codemap/`; automatically migrates an old map in `floorplan/` (legacy).
- Skill **diagram**: 50+ static diagram types; skins in `~/.vibe-kit/diagram/profiles/`, still reads the old `.diagram-design` marker (legacy); commands `export-diagram` · `import-*` · `diagram-profile` · `diagram-doctor`.
- Plugin docs in `docs/` (installation, each skill, configuration, gate, hooks, development, troubleshooting); hook and gate tests; `tools/check.mjs`.
