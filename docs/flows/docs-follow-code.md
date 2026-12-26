# Docs that follow the code

> Last updated: 2026-12-26

You ask for a change, and Claude Code is made to update the matching docs before it finishes. You only step in when a push is refused.

## Flow

```mermaid
flowchart TD
  A[/You open a session/] --> B[Claude gets the docs rules and the list of flows]
  B --> C[/You ask for a change/]
  C --> D[Claude edits code, each edited file is noted]
  D --> E{Claude wants to finish: docs behind, or a flow touched?}
  E -- No --> H[Turn ends]
  E -- Yes --> F[Stopped once, with the docs to look at]
  F --> G[Claude updates them, or says why not]
  G --> H
  H --> I[/You push/]
  I --> J{Docs behind on the whole branch?}
  J -- No --> K[Pushed]
  J -- Yes --> L[Push refused, with the list]
```

Slanted boxes are things you do. Everything else runs by itself.

## Who does what

| Step | Who | When |
|---|---|---|
| Give Claude the docs rules | Hook | A session starts |
| Point out history or overlong text in a doc | Hook | Right after Claude writes it |
| Rebuild the page people read (`docs/flows/index.html`) | Hook | Right after Claude writes a file in `docs/flows/` |
| Ask for a recap of a flow | Hook | Right after Claude writes a file in `docs/flows/` |
| Tell you how the flow works now | Claude | In its last message of that turn |
| Stop Claude when docs are behind | Hook | Claude tries to finish; once per turn |
| Check the whole branch | Git hook | You push, whichever tool wrote the code |
| Turn it on for a repo | **You** | Once, by asking to set up docs (`/vibe-kit:docs-kit init` or `adopt`) |

## States and limits

| On screen | Means | What to do |
|---|---|---|
| `docs-gate: N place(s) where docs did not follow code` | A doc that must change was not touched | Claude fixes it; at a push, ask it to |
| `Flow docs (docs/flows/), asked once for this turn's edits` | Code of a flow changed, or a new entry point has no flow | Nothing; Claude answers |
| `check … still holds` | A reminder from a `"level": "warn"` rule | Look if you think the doc changed; it never blocks |

- The session hooks that watch edits and stop Claude work in Claude Code only. Other agents get the rules at session start and the check at push.
- A new entry point is asked about once per session, and only if its path matches `flows.entry`.

## Easy to get wrong

- **It checks that a doc was touched, not that it is right.** For wrong content, ask for a docs audit.
- **A forgotten flow doc never refuses a push.** Flow rules only remind there, because most edits near a flow do not change it.
- **A feature added inside an existing file is not noticed as new.** Only new files are; ask Claude to write the flow.
- **Claude can answer "no change needed".** The hook accepts that the second time, so read the reason it gives.

Code: [hooks.md](../hooks.md) · [docs-gate.md](../docs-gate.md)
