# Docs that follow the code

> Last updated: 2026-12-27

Docs fall behind because nobody remembers to update them. Here, Claude Code is made to update the matching docs before it finishes a change, so what you read stays true.

You work as usual. You step in only when a push is refused because a doc was forgotten.

```mermaid
flowchart TD
  A[/"You ask for a change"/] --> B["Claude edits the code"]
  B --> C{"Docs behind, or a feature changed?"}
  C -- No --> F["Claude finishes"]
  C -- Yes --> D["Claude is stopped once, with the docs to look at"]
  D --> E["Claude updates them, or says why not"]
  E --> F
  F --> G[/"You push"/]
  G --> H{"Docs behind on the whole branch?"}
  H -- No --> I["Pushed"]
  H -- Yes --> J["Push refused, with a list"]
  J --> A
```

1. **You ask for a change.** Claude edits the code, and each edited file is noted.
2. When Claude wants to finish with docs behind, it is stopped once and told which docs to look at.
3. Claude updates them, or tells you why nothing had to change. If a feature works differently now, it tells you the new steps.
4. **You push.** The whole branch is checked, whichever tool wrote the code.
5. If a doc was forgotten, the push is refused with a list. **Ask Claude to fix it**, then push again.
