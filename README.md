# vibe-kit

A Claude Code plugin, usable from other coding agents too, that gives **every project a full set of docs, and keeps the docs from being left behind as the code moves on**.

One command builds the whole doc set for a repo (README, CLAUDE.md, architecture, system design, API, data, operations…). After that, hooks run on their own: if Claude edits code but forgets the docs, it cannot end its turn. It also ships an interactive code map and a static diagram generator for documentation.

> Last updated: 2026-11-29 · Version 0.6.0 · [Changelog](CHANGELOG.md)

<p align="center">
  <img src="docs/images/vibe-kit-overview.svg" width="100%" alt="How vibe-kit works: your coding agent (Claude Code, Codex, Gemini, Cursor, Copilot…) calls four skills — diagram, docs-kit, docs, code-map — that write the docs and build the code map. On every commit and push, git hooks block a push while docs are stale and refresh the code map; a session-start hook gives the agent the docs rules and map status.">
</p>

## What's in the plugin

| Skill | Call | What it does |
|---|---|---|
| **docs-kit** | `/vibe-kit:docs-kit` | Sets up the doc set for the repo's size, writes the code ⇒ docs mapping table (`.docs-kit.json`), installs the check gate into git and CI |
| **docs** | `/vibe-kit:docs` | Writes, updates and audits individual docs: CLAUDE.md, README, `docs/`; splits an overly long CLAUDE.md; finds docs that drifted from the code |
| **code-map** | `/vibe-kit:code-map` | Interactive code map: every block, file and route with a name and description, linked by imports and HTTP requests; Q&A on the map |
| **diagram** | `/vibe-kit:diagram` | On request only: polished HTML/SVG/PNG diagrams for slides, reports, a README hero — 50+ types. Everyday docs use Mermaid blocks instead |

| Hook (runs automatically, no call needed) | When | What it does |
|---|---|---|
| `SessionStart` | Session opens | Reminds the repo's docs rules, where to read the handoff, which docs are currently out of date |
| `PostToolUse` | Claude edits / creates a file | Records the file just changed in this session |
| `Stop` | Claude is about to end its turn | Code changed but its doc did not ⇒ blocks once and says exactly which doc to fix |

All hooks are **silent** in a repo without `.docs-kit.json`, so installing the plugin does not affect projects that don't use the kit.

## Installation

In Claude Code:

```
/plugin marketplace add ducnm1410/vibe-kit
/plugin install vibe-kit@vibe-kit
```

The repo is private, so the machine needs a GitHub login with read access to it (`gh auth login`). Details, updating, uninstalling: [docs/installation.md](docs/installation.md).

**Other agents** (Codex, Gemini CLI, Antigravity, Cursor, Copilot, OpenCode, Windsurf, Qwen Code, Amp, Cline, Kiro): clone the repo and run `node install.mjs --hooks` — see [docs/other-agents.md](docs/other-agents.md).

**Requires:** Claude Code (or another agent above) · Node.js ≥ 18 · git. The `diagram` skill needs Python 3 when exporting PNG / PDF.

## Quick use

```
# New project / no docs yet: scans the repo, proposes a file list, asks before writing
/vibe-kit:docs-kit init

# Project that already has docs: adds only what's missing + the gate, never overwrites
/vibe-kit:docs-kit adopt

# Are the docs out of date with the code?
/vibe-kit:docs-kit check

# Code map / diagrams
/vibe-kit:code-map
/vibe-kit:diagram draw the login flow as a sequence diagram
```

You don't need to remember the commands: plain language works too ("set up docs for this repo", "draw a code map", "are the docs out of date?").

## The doc set it creates

`docs-kit` picks a tier from the repo (counts code files, checks for a backend / DB / background jobs / deploy config). You can force a tier with `--tier`.

| Tier | When | Files |
|---|---|---|
| **small** | < 60 code files, one block | README · CLAUDE.md · CHANGELOG · `.docs-kit.json` · gate |
| **medium** | 2+ blocks (backend + DB…) or > 60 files | + ARCHITECTURE · DECISIONS · COMMANDS · RUNBOOK · CONTRIBUTING · docs rules for Claude · git hook · API (if there is a backend) · DATA_MODEL (if there is a DB) |
| **large** | > 400 files, or backend + DB + background jobs + deploy | + SYSTEM_DESIGN · DATABASE_CHANGES · EXECUTION_PLAN · HANDOFF_LOG · specs · SECURITY |

What question each doc answers and when to update it: [docs/doc-set.md](docs/doc-set.md).

## Keeping docs in step with code

Four layers, from soft to hard:

1. **Rules in CLAUDE.md**: Claude reads them every turn.
2. **Claude Code hooks** (this plugin): block Claude from ending its turn while the docs have not followed.
3. **Git pre-push** (in the shared `.git/hooks`, every worktree): checks the whole branch before it leaves your machine, so multi-commit work isn't blocked commit by commit; also stops people who code by hand.
4. **CI** (`.github/workflows/docs-gate.yml`): the last net on push / opening a PR — added automatically only when the repo already uses GitHub Actions.

All four read the same `.docs-kit.json` table. The gate only catches **forgotten** doc updates; to catch docs whose **content is wrong**, run `/vibe-kit:docs audit` periodically. Details: [docs/docs-gate.md](docs/docs-gate.md) · [docs/configuration.md](docs/configuration.md) · [docs/hooks.md](docs/hooks.md).

## Documentation

| Doc | Contents |
|---|---|
| [docs/installation.md](docs/installation.md) | Install, update, uninstall, install for teammates, different Claude Code profiles |
| [docs/docs-kit.md](docs/docs-kit.md) | Each `docs-kit` mode: init · adopt · check · install-gate · tune |
| [docs/doc-set.md](docs/doc-set.md) | Each doc file: what question it answers, when to update it, where its template lives |
| [docs/configuration.md](docs/configuration.md) | Every field of `.docs-kit.json`, with examples |
| [docs/docs-gate.md](docs/docs-gate.md) | The `docs-gate.mjs` gate: how to call it, exit codes, skipping with a reason, git hook, CI |
| [docs/hooks.md](docs/hooks.md) | The three hooks: what they do, where data lives, turning off / warn-only |
| [docs/code-map.md](docs/code-map.md) | Code map: build, update, Q&A (any agent or model), export, health check |
| [docs/other-agents.md](docs/other-agents.md) | Using the skills from Codex, Gemini CLI, Cursor, Copilot and other agents: `install.mjs`, hooks |
| [docs/diagram.md](docs/diagram.md) | Static diagrams: diagram types, skins / profiles, PNG/PDF export |
| [docs/docs-skill.md](docs/docs-skill.md) | The `docs` skill: init · update · readme · audit · refactor |
| [docs/development.md](docs/development.md) | Repo layout, running tests, self-check, releasing a new version |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Common errors and fixes |

## Repo layout

```
.claude-plugin/     plugin.json + marketplace.json (plugin manifests)
hooks/              hooks.json + 3 Claude Code hooks (session-start · track-edit · stop-gate) · agent-hook.mjs (other agents) · context.mjs (shared notes)
install.mjs         installs the skills (and a session-start hook) for other agents
skills/
  docs-kit/         SKILL.md · scripts/ (detect · install-gate · docs-gate) · templates/ (doc set templates)
  docs/             SKILL.md · rules/ · references/ · templates/
  code-map/         SKILL.md · scripts/ · assets/ (map UI) · tests/
  diagram/          SKILL.md · references/ · assets/ · scripts/
tests/              hook tests
tools/check.mjs     self-check before release
docs/               the plugin's own documentation
```

## License

The source code belongs to ducnm1410, for internal use. Some components are based on open-source code: original licenses in [.upstream-licenses/](.upstream-licenses/README.md).
