# Using vibe-kit with other coding agents

> Last updated: 2026-12-13

vibe-kit is a Claude Code plugin, but its four skills are plain [Agent Skills](https://agentskills.io) (`SKILL.md` + scripts), so other agents can use them too. The git hooks (docs gate, code map refresh after each commit) belong to git and work whichever agent, or person, commits.

## Install

Clone the kit somewhere it can stay, then run its installer:

```
git clone https://github.com/ducnm1410/vibe-kit-docs.git ~/vibe-kit
node ~/vibe-kit/install.mjs --hooks
```

It links each skill (`code-map`, `diagram`, `docs`, `docs-kit`) into the folders agents read skills from. Links follow the clone, so `git pull` in `~/vibe-kit` updates every agent.

| Folder | Read by |
|---|---|
| `~/.agents/skills` | Codex, Gemini CLI, Cursor, GitHub Copilot CLI, OpenCode, Windsurf / Devin, Qwen Code, Amp, Cline |
| `~/.gemini/config/skills` | Antigravity (only if `~/.gemini` exists) |
| `~/.copilot/skills` | Copilot in VS Code (only if `~/.copilot` exists) |
| `~/.kiro/skills` | Kiro (only if `~/.kiro` exists) |

Options: `--project <dir>` installs into one project (`.agents/skills`) instead of your home folder · `--copy` copies instead of linking (machines where links aren't allowed) · `--dry-run` shows what it would do · `--uninstall` removes everything it added. A different skill that already has one of these names is left alone and reported. Claude Code users install the plugin instead ([installation.md](installation.md)). Aider has no skills support.

## Session-start notes (`--hooks`)

With `--hooks`, each agent that has a home folder on the machine also gets `hooks/agent-hook.mjs` as a session-start hook. It adds the same notes the Claude Code plugin does: the repo's docs rules (`.docs-kit.json`), docs out of step with uncommitted changes, and the code map (it refreshes a map that fell behind in the background and says what is left to describe). Existing settings are kept; a settings file that isn't plain JSON is left alone and named, with the command to add by hand.

| Agent | Where the hook goes | Notes |
|---|---|---|
| Codex | `~/.codex/hooks.json` | Trust it once with `/hooks` |
| Gemini CLI | `~/.gemini/settings.json` | |
| Antigravity | `~/.gemini/config/hooks.json` | |
| Qwen Code | `~/.qwen/settings.json` | |
| Cursor | `~/.cursor/hooks.json` | |
| GitHub Copilot | `~/.copilot/hooks/vibe-kit.json` | |
| Windsurf / Devin | `~/.config/devin/config.json` | |
| OpenCode, Amp | — | Hooks are TypeScript plugins there; the agent can still run `node codemap/query.mjs status` |
| Cline, Kiro | — | Not wired yet |

The Claude Code plugin's other two hooks (recording edits, blocking the end of a turn while docs lag) have no equivalent elsewhere; the git `pre-push` docs gate covers the same ground for every agent.

## Calling the skills

Ask in plain words ("set up docs for this repo", "draw a code map", "update the code map"); agents pick skills from their descriptions. Some also take an explicit name: `$code-map` in Codex, `/code-map` where the agent offers skills as commands. Inside the skills, `${CLAUDE_SKILL_DIR}` means the skill's own folder; each SKILL.md says so for agents that don't fill it in.

## Asking questions on the code map

The map's Ask bar answers through whichever agent CLI is installed: Claude Code, Codex, Gemini CLI, Qwen Code or Cursor (each in its read-only mode), any other agent with `--agent-cmd`, or any model behind an OpenAI-compatible API with `--api-base`. See [code-map.md](code-map.md#ask-with-any-agent-or-model).
