# vibe-kit

**Docs that keep up with your code, for whichever AI coding agent you use.**

When an AI agent writes most of the code, the docs fall behind within days: the README describes last week's app, nobody knows which file does what, and the next session starts by re-reading everything. vibe-kit fixes that. One request sets up a complete doc set sized to the repo; from then on git hooks and agent hooks keep the docs and an interactive code map in step with every change, without you having to remember.

It works in **Claude Code** (as a plugin) and in **Codex, Gemini CLI, Antigravity, Cursor, GitHub Copilot, OpenCode, Windsurf, Qwen Code, Amp, Cline and Kiro** (as Agent Skills). The code map's Ask bar answers through any of those agents, or **any model** behind an OpenAI-compatible API, local ones included.

> Last updated: 2026-12-26 · Version 0.8.0 · [Changelog](CHANGELOG.md)

<p align="center">
  <img src="docs/images/vibe-kit-overview.svg" width="100%" alt="How vibe-kit works: your coding agent (Claude Code, Codex, Gemini, Cursor, Copilot…) calls four skills — diagram, docs-kit, docs, code-map — that write the docs and build the code map. On every commit and push, git hooks block a push while docs are stale and refresh the code map; a session-start hook gives the agent the docs rules and map status.">
</p>

## What you get

- **A full doc set in one request.** README, CLAUDE.md, CHANGELOG, architecture, API, data model, runbook, decisions, specs…, chosen by the size of the repo and written from the real code, with Mermaid diagrams inside the docs.
- **Docs that can't silently drift.** A table in `.docs-kit.json` maps code to the docs that describe it. A git pre-push gate (and CI, where the repo has it) refuses a push whose code changed while its docs didn't, whoever wrote the code.
- **How each feature works, in plain words.** `docs/flows/` has one page per feature: what it is for, a diagram of its flow, and the steps, with the ones you do marked. In Claude Code, hooks ask for it when a flow changes and have Claude tell you the new steps. They also build one HTML page from those files, with search and drawn diagrams, for people who don't read Markdown.
- **A living map of the codebase.** Every module, file and endpoint with a plain-language name and description, linked by imports and HTTP calls, with guided flows, a health check (exposed secrets, open endpoints) and a start-here tour. It refreshes itself after every commit, at no token cost.
- **Ask your codebase anything.** The map's Ask bar answers through your own agent, read-only: Claude Code, Codex, Gemini CLI, Qwen Code, Cursor, any other agent CLI, or any model from OpenAI, Google, DeepSeek, OpenRouter, Ollama, LM Studio and the like.
- **Diagrams that look designed.** On request, polished SVG / PNG / PDF diagrams in 50+ types for slides, reports and READMEs (like the one above).
- **Nothing to install in the project.** Plain Node scripts, no dependencies. Silent in repos that don't use the kit.

**Good for:** starting a new project with docs from day one · taking over a codebase nobody documented · onboarding a teammate (or a fresh agent session) in minutes · vibe-coding without losing track of what the app has become.

## Install

**Claude Code**

```
/plugin marketplace add ducnm1410/vibe-kit-docs
/plugin install vibe-kit@vibe-kit
```

**Codex, Gemini CLI, Antigravity, Cursor, Copilot, OpenCode, Windsurf, Qwen Code, Amp, Cline, Kiro**

```
git clone https://github.com/ducnm1410/vibe-kit-docs.git ~/vibe-kit
node ~/vibe-kit/install.mjs --hooks
```

This links the skills into the folders those agents read (`~/.agents/skills` and a few agent-specific ones) and adds a session-start hook to each agent found on the machine; `git pull` in `~/vibe-kit` updates them all. Details: [docs/other-agents.md](docs/other-agents.md).

**Requires** Node.js ≥ 18 and git; Python 3 only for PNG / PDF export of diagrams. Updating and uninstalling: [docs/installation.md](docs/installation.md).

## Use it

Ask in plain words, in any agent:

- *"Set up docs for this repo"*: scans the repo, proposes the file list, asks before writing.
- *"Are the docs out of date?"*: lists the docs that lag the code and fixes them.
- *"How does the invoice export work again?"*: answers from the flow's page, checked against the code.
- *"Draw a code map"* / *"update the code map"*: builds or refreshes the interactive map and opens it.
- *"Draw the login flow as a sequence diagram"*: a polished diagram.

Explicit commands, if you prefer: in Claude Code `/vibe-kit:docs-kit init` · `adopt` · `check`, `/vibe-kit:code-map`, `/vibe-kit:diagram`, `/vibe-kit:docs audit`; in Codex `$docs-kit`, `$code-map`; elsewhere, the skill names `docs-kit`, `docs`, `code-map`, `diagram`.

## What's inside

| Skill | What it does |
|---|---|
| **docs-kit** | Sets up the doc set for the repo's size, writes the code ⇒ docs table (`.docs-kit.json`), installs the gate in git and CI, builds the code map |
| **docs** | Writes, updates and audits individual docs (CLAUDE.md, AGENTS.md, README, `docs/`); splits an overlong CLAUDE.md; slims docs that grew long or mixed; finds docs whose content drifted |
| **code-map** | The interactive code map: names, descriptions, connections, flows, health check, Ask bar; a blueprint from a PRD before any code exists |
| **diagram** | On request: polished HTML / SVG / PNG / PDF diagrams, 50+ types, your own brand skin; imports draw.io, Mermaid, Excalidraw, PlantUML |

| Runs by itself | Where | What it does |
|---|---|---|
| Git **pre-push** gate | Every agent, and people | Blocks a push while code changed and its docs didn't (whole branch, so multi-commit work isn't blocked commit by commit) |
| Git **post-commit** | Every agent, and people | Refreshes the code map in the background: new files, renames, changed flows; no tokens |
| **Session start** | Claude Code, Codex, Gemini CLI, Antigravity, Qwen, Cursor, Copilot, Windsurf | Tells the agent the repo's docs rules, the docs out of step, and the map's status |
| **Edit tracking + Stop** | Claude Code | Won't let the agent end its turn with docs lagging; blocks once and names the doc to fix. Notes text that is too long or in the wrong doc. Asks whether a flow changed, and for a recap to you |

Everything is silent in a repo without `.docs-kit.json` or a code map.

## The doc set

`docs-kit` picks a tier from the repo (code file count, backend, database, background jobs, deploy config); `--tier` forces one.

| Tier | When | Files |
|---|---|---|
| **small** | < 60 code files, one part | README · CLAUDE.md · CHANGELOG · `.docs-kit.json` · gate |
| **medium** | 2+ parts (backend + DB…) or > 60 files | + ARCHITECTURE · flows · DECISIONS · COMMANDS · RUNBOOK · CONTRIBUTING · docs rules for the agent · git hook · API (with a backend) · DATA_MODEL (with a DB) |
| **large** | > 400 files, or backend + DB + jobs + deploy | + SYSTEM_DESIGN · DATABASE_CHANGES · EXECUTION_PLAN · HANDOFF_LOG · specs · SECURITY |

What question each doc answers and when to update it: [docs/doc-set.md](docs/doc-set.md).

## How docs stay in step

Four layers, from soft to hard, all reading the same `.docs-kit.json`:

1. **Rules in the agent's instructions** (CLAUDE.md): read every turn.
2. **Agent hooks**: remind at session start; in Claude Code, also block ending a turn while docs lag.
3. **Git pre-push** (shared `.git/hooks`, every worktree): checks the whole branch before it leaves the machine, whoever wrote the code.
4. **CI** (`.github/workflows/docs-gate.yml`): the last net on push and pull requests, added only where the repo already uses GitHub Actions.

The gate catches **forgotten** updates; to catch docs whose **content** is wrong, ask for a docs audit now and then. Details: [docs/docs-gate.md](docs/docs-gate.md) · [docs/configuration.md](docs/configuration.md) · [docs/hooks.md](docs/hooks.md).

## Documentation

| Doc | Contents |
|---|---|
| [docs/installation.md](docs/installation.md) | Install, update, uninstall, teammates, Claude Code profiles |
| [docs/other-agents.md](docs/other-agents.md) | Codex, Gemini CLI, Cursor, Copilot and the rest: `install.mjs`, hooks, calling the skills |
| [docs/docs-kit.md](docs/docs-kit.md) | Each `docs-kit` mode: init · adopt · check · install-gate · tune |
| [docs/doc-set.md](docs/doc-set.md) | Each doc file: what it answers, when to update it, its template |
| [docs/flows/](docs/flows/README.md) | How vibe-kit itself works from your side, as flow docs |
| [docs/configuration.md](docs/configuration.md) | Every field of `.docs-kit.json`, with examples |
| [docs/docs-gate.md](docs/docs-gate.md) | The gate: calling it, exit codes, skipping with a reason, git hook, CI |
| [docs/hooks.md](docs/hooks.md) | The Claude Code hooks: what they do, where data lives, turning off / warn-only |
| [docs/code-map.md](docs/code-map.md) | Code map: build, keep up to date, ask with any agent or model, export, health check |
| [docs/diagram.md](docs/diagram.md) | Diagrams: types, skins / profiles, PNG / PDF export |
| [docs/docs-skill.md](docs/docs-skill.md) | The `docs` skill: init · update · readme · audit · refactor · flow |
| [docs/development.md](docs/development.md) | Repo layout, tests, CI, self-check, releasing |
| [docs/troubleshooting.md](docs/troubleshooting.md) | Common errors and fixes |

## Repo layout

```
.claude-plugin/     plugin.json + marketplace.json (Claude Code plugin manifests)
.github/workflows/  CI: tests and self-check on Linux, macOS, Windows
install.mjs         installs the skills (and a session-start hook) for other agents
hooks/              Claude Code hooks (session-start · track-edit · stop-gate) · agent-hook.mjs (other agents) · context.mjs (shared notes) · flows.mjs (flow docs)
skills/
  docs-kit/         SKILL.md · scripts/ (detect · install-gate · docs-gate) · templates/
  docs/             SKILL.md · rules/ · references/ · templates/
  code-map/         SKILL.md · scripts/ · assets/ (map UI, server) · references/ · tests/
  diagram/          SKILL.md · references/ · assets/ · scripts/
tests/              hook and installer tests
tools/check.mjs     self-check before release
docs/               the kit's own documentation
```

## License

The source code belongs to ducnm1410, for internal use. Some components are based on open-source code; their original licenses are in [.upstream-licenses/](.upstream-licenses/README.md).
