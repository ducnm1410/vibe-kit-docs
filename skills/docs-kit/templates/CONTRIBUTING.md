# Contributing to {{PROJECT_NAME}}

> Last updated: {{YYYY-MM-DD}}

## Workflow

1. Branch from `{{main}}`: `{{feat|fix|docs}}/<short-description>`.
2. Code + **docs on the same branch** — every PR / push must include the docs its code needs (mapping table in `.docs-kit.json`; the pre-push gate blocks if they are missing). Intermediate commits may land without docs.
3. Run the gate: `{{lint}}` · `{{test}}` · `node scripts/docs-gate.mjs`.
4. Commit following [Conventional Commits](https://www.conventionalcommits.org/): `feat(scope): …`, `fix(scope): …`, `docs: …`.
5. Open a PR describing: why · what changed · how it was verified (paste command output).

## Code conventions

- {{Language / style / formatter}}
- {{File and directory naming}}
- {{Error handling, logging}}

## Testing

- {{Where tests live, how to run them, minimum coverage}}

## Skipping the docs gate

Only when the change truly does not affect behavior (color tweak, typo fix): `DOCS_SKIP="<reason>" git push …`. The reason must be readable in the log.

## Git hook (once per clone)

```bash
node scripts/docs-gate.mjs --install-hook   # pre-push docs check, shared by all worktrees of this clone
```
