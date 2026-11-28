# Plugin hooks

> Last updated: 2026-11-28
> Declared in `hooks/hooks.json`. Claude Code runs them automatically while the plugin is enabled. Every hook exits immediately and prints nothing in a repo without `.docs-kit.json`.

| Hook | Event | File | What it does | Timeout |
|---|---|---|---|---|
| Rules reminder | `SessionStart` | `hooks/session-start.mjs` | Puts into context: the rules in `.docs-kit.json`, where the handoff is, the code-map query command (if `codemap/` exists), and the number of places where docs are out of date in uncommitted files | 15 s |
| Record edits | `PostToolUse` (Edit · Write · MultiEdit · NotebookEdit) | `hooks/track-edit.mjs` | Appends the path of the file Claude just edited to `$TMPDIR/vibe-kit/<session_id>.files` | 10 s |
| Block ending | `Stop` | `hooks/stop-gate.mjs` | Runs the gate on exactly the files this session edited; on failure returns `decision: block` with the list of docs to fix | 30 s |

## The Stop hook in detail

- **It only considers files this session itself edited**, not the whole working tree. That way several parallel Claude sessions on the same repo do not block each other by mistake.
- **It blocks at most once per turn.** When Claude stops again (`stop_hook_active = true`), the hook only prints a warning to stderr and lets it through, so there is no infinite loop.
- The message tells Claude to fix the right doc to match the current code and to update the CHANGELOG and the date line; if the change does not need docs, to tell you why instead of editing docs for show.
- Messages are in English, for example `docs-gate: N place(s) where docs did not follow code`.
- A broken `.docs-kit.json` ⇒ prints one warning line (`.docs-kit.json is invalid — skipping the docs gate`) and does not block.

## Turning off or relaxing

| To | Do |
|---|---|
| Warn only, don't block | `"hooks": { "stop": "warn" }` in `.docs-kit.json` |
| Turn off the Stop hook for this repo | `"hooks": { "stop": "off" }` |
| Temporarily turn off the whole plugin | `/plugin` → pick vibe-kit → Disable |

## Data the hooks write

Only one list-of-paths file per session, in the operating system's temp directory (`$TMPDIR/vibe-kit/`), with no file contents. The operating system cleans the temp directory on its own.
