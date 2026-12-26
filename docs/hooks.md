# Plugin hooks

> Last updated: 2026-12-26
> Declared in `hooks/hooks.json`. Claude Code runs them automatically while the plugin is enabled. Every hook exits immediately and prints nothing in a repo without `.docs-kit.json`.

| Hook | Event | File | What it does | Timeout |
|---|---|---|---|---|
| Rules reminder | `SessionStart` | `hooks/session-start.mjs` | Puts into context: docs rules, handoff, flows, the code-map query command, how many docs lag uncommitted code | 15 s |
| Record edits | `PostToolUse` (Edit · Write · MultiEdit · NotebookEdit · Bash · PowerShell) | `hooks/track-edit.mjs` | Notes each file Claude edited, also through a shell command; for a doc, also checks the new text; for a flow doc, asks for a recap and rebuilds the HTML page | 10 s |
| Block ending | `Stop` | `hooks/stop-gate.mjs` | Runs the gate on exactly the files this session edited; on failure returns `decision: block` with the list of docs to fix; also asks about [flows](#flow-docs) | 30 s |

## The check on new doc text

When Claude writes to a doc, the edit hook tells it at once if the new text has an overlong line or cell or puts history in a current-state doc. It judges only the lines just written, and never blocks. Turn it off with `"shape": false` in `.docs-kit.json`.

## Flow docs

On when `.docs-kit.json` has [`flows`](configuration.md#flows). Code: `hooks/flows.mjs`.

| When | What the hook does |
|---|---|
| Session start | Lists the flows, and tells the agent to answer "how does X work" from them |
| Claude writes `docs/flows/<name>.md` | Asks it to tell you how the flow works now; once per file per turn |
| Claude writes any file in `docs/flows/`, `flows.page` set | Rebuilds the [HTML page](docs-kit.md#the-page-people-read); speaks up only when a diagram could not be drawn |
| Claude finishes after editing a flow's code, flow doc untouched | Asks once whether the flow changed |
| Claude finishes after creating a file that matches `flows.entry`, no flow doc written | Asks once whether it needs one |

Each turn is judged on its own edits, so "the flow did not change" is not asked again until the code changes again.
Limits:

- A new feature is noticed only when it adds a file under `flows.entry`. One added inside existing files relies on the session-start rule.
- With `"stop": "warn"` the questions go to stderr, which Claude does not read. Set `flows.stop` to `block` to have them answered while the gate itself only warns.
What this looks like from your side: [flows/docs-follow-code.md](flows/docs-follow-code.md).

## Files changed by a shell command

`sed -i`, a heredoc, a script or a formatter changes files without the edit tools. After each shell command the hook takes the files that git shows as changed (or that the command committed) and that were written while it ran.
A command longer than 10 seconds must also name the file, so work a parallel session saves meanwhile is not counted. Files written by a background command are not seen; the pre-push gate still checks them.

## The Stop hook in detail

- **It only considers files this session itself edited**, not the whole working tree. That way several parallel Claude sessions on the same repo do not block each other by mistake.
- **It blocks at most once per turn.** When Claude stops again (`stop_hook_active = true`), the hook only prints a warning to stderr and lets it through, so there is no infinite loop.
- The message tells Claude to replace the lines that became false, add one CHANGELOG line, and not append notes. If a doc is still right, only its date changes; if the change needs no docs, Claude tells you why.
- It does not mention how long existing docs are. That is `/vibe-kit:docs refactor docs`.
- Messages are in English, for example `docs-gate: N place(s) where docs did not follow code`.
- A broken `.docs-kit.json` ⇒ prints one warning line (`.docs-kit.json is invalid — skipping the docs gate`) and does not block.

## Turning off or relaxing

| To | Do |
|---|---|
| Warn only, don't block | `"hooks": { "stop": "warn" }` in `.docs-kit.json` |
| Turn off the Stop hook for this repo | `"hooks": { "stop": "off" }` |
| Temporarily turn off the whole plugin | `/plugin` → pick vibe-kit → Disable |

## Data the hooks write

Three small files per session (the edited paths, where the repo stood at the start, and which flow questions were asked), in the operating system's temp directory (`$TMPDIR/vibe-kit/`): paths and hashes, no file contents. The operating system cleans the temp directory on its own.
