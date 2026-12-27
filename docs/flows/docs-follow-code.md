# Docs that follow the code

> Last updated: 2026-12-27

You ask for a change, and Claude Code updates the matching docs before it finishes. You step in only when a push is refused.

1. **You ask for a change.** Claude edits the code, and each edited file is noted.
2. When Claude wants to finish with docs behind, it is stopped once and told which docs to look at.
3. Claude updates them, or tells you why nothing had to change. If a feature works differently now, it tells you the new steps.
4. **You push.** The whole branch is checked, whichever tool wrote the code.
5. If a doc was forgotten, the push is refused with a list. **Ask Claude to fix it**, then push again.
