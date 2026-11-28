# Installation

> Last updated: 2026-11-28

## Requirements

| Item | Why | Check |
|---|---|---|
| Claude Code | runs the plugin | `claude --version` |
| Node.js ≥ 18 | all scripts and hooks | `node --version` |
| git | the docs gate reads changes through git | `git --version` |
| GitHub CLI, logged in | the plugin repo is private | `gh auth status` |
| Python 3 (optional) | `diagram` PNG / PDF export | `python3 --version` |

## Install

In a Claude Code session:

```
/plugin marketplace add ducnm1410/vibe-kit
/plugin install vibe-kit@vibe-kit
```

Check: type `/vibe-kit:` and you should see the 4 skills `docs-kit` · `docs` · `code-map` · `diagram`. Hooks take effect from the next new session.

### Install from a local folder (while editing the plugin)

```
/plugin marketplace add ~/Desktop/vibe-kit
/plugin install vibe-kit@vibe-kit
```

After editing files: `/plugin marketplace update vibe-kit`, then open a new session.

## Multiple Claude Code profiles

Each config directory (e.g. `~/.claude`, `~/.claude-work`, `~/.claude-personal`) has its own plugin list. Run the two install commands in **every** profile you use. This replaces copying loose skills into `~/<profile>/skills/`, because loose copies drift apart over time.

## Update

```
/plugin marketplace update vibe-kit
```

The version is recorded in `.claude-plugin/plugin.json`; per-release changes are in [CHANGELOG.md](../CHANGELOG.md).

## Uninstall

```
/plugin uninstall vibe-kit@vibe-kit
/plugin marketplace remove vibe-kit
```

Uninstalling the plugin does **not** delete files already generated in your repos (docs, `.docs-kit.json`, `scripts/docs-gate.mjs`, the git hook in `.git/hooks` — remove it with `node scripts/docs-gate.mjs --uninstall-hook`). Those files belong to the repo and keep working without the plugin: the git hook and CI only need Node.

## For teammates

1. Grant read access to the `ducnm1410/vibe-kit` repo on GitHub.
2. They run the two install commands above.
3. In each project repo they clone, run `node scripts/docs-gate.mjs --install-hook` once (the project's CONTRIBUTING says so).

## Replacing the old skills

This plugin replaces the skills previously installed one by one. After installing and trying it, delete the loose copies so Claude does not have to choose between two similar skills:

| Old loose copy | Replaced by |
|---|---|
| `dev-docs` | `vibe-kit:docs` |
| `agent-md-refactor` | `vibe-kit:docs refactor` |
| `diagram-design` (including the copy in each project's `.claude/skills/`) | `vibe-kit:diagram` (reads the `.diagram-design` marker and old profiles in `~/.diagram-design/profiles/`) |
| floorplan | `vibe-kit:code-map` (an old map in the `floorplan/` folder is recognized and migrated to `codemap/`) |
