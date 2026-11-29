# code-map: interactive code map

> Last updated: 2026-11-29

Builds `codemap/index.html`: one zoomable page in which every block, file and route has a name and a one-line plain-language description, linked by imports and HTTP requests. It has an Ask box for Q&A, step-by-step guided flows, a "Start here" tour, and a health check. The `codemap/` folder is gitignored automatically, so it never gets committed.

## Calling it

```
/vibe-kit:code-map              # first build, or update if it already exists
/vibe-kit:code-map --refresh    # re-read only what changed
```

Plain language works too: "draw a code map", "how does this app fit together", "update the code map".

## What runs the first time

1. **Scan** (`scan.mjs`): finds repos, files, imports, routes, HTTP calls, external packages and hosts.
2. **Split into blocks**: Claude writes `codemap/architecture.json` with 3–9 main blocks, sub-blocks, external services, the tour, and **one guided flow per entry point** — every write action a user can take, every scheduled job, every incoming webhook / callback, and the main read path behind each screen (about 5–10 flows for a small app, 20–30 for a large one).
3. **Build** (`build.mjs`): checks coverage (< 10% of files unassigned), warns about technical wording and oversized blocks.
4. **Describe** (`describe.mjs`): generates a worksheet per file group; Claude (or several parallel agents when the repo has > 150 files) writes a name and description for every file and route.
5. **Recent work** (`recent.mjs`): marks cards that just changed, with a note on why.
6. **Open** (`open.mjs`): starts a local server at `http://127.0.0.1:4378` (or the next free port), and shuts itself down 2 hours after the last tab closes.

## Using the map

| To | Do |
|---|---|
| Ask "how does flow X work" | The **Ask** box on the map (runs a read-only `claude -p` on your own account) |
| Start from a screen | The **Screens** button |
| See health issues | The **Health** button: secrets in code, Supabase tables without RLS, routes anyone can call, oversized files |
| Look up from the command line | `node codemap/query.mjs find "<term>"` · `show <file \| block \| "GET /path">` · `path <a> <b>` · `overview` |
| Send it to someone | The **Export** button, or `node codemap/serve.mjs --export [file] [--include flows,notes,recent,health]` (does not include source code) |
| Stop the server | `node codemap/serve.mjs --stop` |

## For later Claude sessions

Building with `--claude-md` adds a short block to `CLAUDE.local.md` (a personal file, not committed). The block tells later sessions to look things up with `codemap/query.mjs` before searching the code. The skill only adds it with your consent. To turn it off for good: put `<!-- codemap:off -->` in `CLAUDE.local.md`.

## Health check: how to read it

This is an automatic check and does not replace a security audit. It often raises false alarms in these places:
- **Tables "without RLS"**: health only reads migration files. If RLS was enabled by hand in the console, check the real DB.
- **BigQuery or other warehouse SQL** (`CREATE TABLE IF NOT EXISTS`) can be misread as a table named `if`.

## Old maps

A repo with a `floorplan/` folder (the old map) is migrated to `codemap/` automatically on the next run, and the old block in `CLAUDE.local.md` is replaced by the new one.

## Flows stay correct

Every refresh lists the flows whose steps pass through a file or route that was edited, moved or deleted since the last build, and Claude re-reads and fixes those flows (`review_flows` in the refresh's NEXT list). New entry points (a new write action, job or webhook) get a new flow. Anything not covered by a flow can be asked in the Ask bar, or saved as a flow with **Flows → Request a new flow**.

## Keeps itself up to date

After the first build, the map updates its structure on its own, without tokens:

- **After every commit:** a git `post-commit` hook (installed by the skill, in the shared `.git/hooks`) runs `refresh.mjs --auto` in the background. The commit isn't slowed.
- **At the start of each Claude Code session:** if the map is behind HEAD (a pull, a branch switch), the SessionStart hook refreshes it in the background.
- **What needs a model** (descriptions for new files and routes, flows whose code changed) waits in `codemap/.cache/pending.json`. Claude is told about it at session start, and the next "update the code map" finishes it.

Turn it off for a repo: `git config codemap.auto false` (or `CODEMAP_AUTO=0 git commit …` once). Remove the hook: `node <skill>/scripts/hook.mjs uninstall .`. An existing `post-commit` hook is kept as `post-commit.local` and still runs first. Under another hook manager (`core.hooksPath`, e.g. husky), `hook.mjs install` prints the line to add to its post-commit hook.

## Ask with any agent or model

The map's Ask bar runs on whatever answers questions on your machine. Built in: **Claude Code** (`claude -p`, read-only tools), **Codex** (`codex exec`, read-only sandbox), **Gemini CLI** (`gemini -p --approval-mode plan`), **Qwen Code** (`qwen -p --approval-mode plan`) and **Cursor** (`cursor-agent -p --mode ask`); point at an unusual install with `--claude`, `--codex`, `--gemini`, `--qwen` or `--cursor <path>`. `serve.mjs` (and `open.mjs`, which passes these through) picks, in order: `--engine <name>` if given; an agent you set up with `--agent-cmd` or `--api-base`; the agent that built the map; then the first one installed.

**Any agent CLI:** `--agent-cmd "<program> <args>"` (or `CODEMAP_AGENT_CMD`). It is run once per question in the codebase root, without a shell, gets the instructions and the question on **stdin**, and must print the answer on **stdout**: a JSON object, or text with one in it (a fenced `json` block is fine). Follow-ups carry the last few questions and answers. Keep it read-only (use the agent's own read-only or sandbox flag).

```
node codemap/serve.mjs --agent-cmd "llm -m <model>"          # Simon Willison's llm: reads the prompt on stdin
node codemap/serve.mjs --agent-cmd "node my-agent.mjs"       # your own script
```

**Any model behind an OpenAI-compatible API** (OpenAI, Gemini, DeepSeek, Mistral, Groq, OpenRouter, and local Ollama, LM Studio, vLLM): `--api-base <url> --model <name>`, with the key in `CODEMAP_API_KEY` (none needed for local servers). The map's server becomes the agent: it gives the model four read-only tools that it runs itself (the map lookups, reading a file, searching the code, listing files), all inside the codebase. Files that usually hold secrets (`.env*`, keys, certificates, `.npmrc`, `credentials.json`…) and the map's own generated files are never read.

```
CODEMAP_API_KEY=… node codemap/serve.mjs --api-base https://api.openai.com/v1 --model gpt-5
CODEMAP_API_KEY=… node codemap/serve.mjs --api-base https://generativelanguage.googleapis.com/v1beta/openai --model gemini-2.5-pro
node codemap/serve.mjs --api-base http://localhost:11434/v1 --model qwen2.5-coder      # Ollama, nothing leaves the machine
```

With `--api-base`, **your questions and the code the model reads are sent to that address**; `open.mjs` says so when it starts. These two kinds of engine answer questions and build flows; changing a blueprint from the map needs an agent whose answers are held to a schema (Claude Code or Codex).
