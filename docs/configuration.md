# `.docs-kit.json`: the code ⇒ docs mapping table

> Last updated: 2026-11-28
> Lives at the root of the project repo. Hooks, the git hook and CI all read this file. In a repo without it, every hook stays silent.

## Full example

```json
{
  "language": "en",
  "tier": "medium",
  "handoff": "CLAUDE.md (🧭 block)",
  "code": ["src/**", "api/**", "shared/**", "supabase/**", "scripts/**", "server.ts"],
  "docs": ["**/*.md", "docs/**"],
  "ignore": ["**/*.test.*", "**/*.spec.*", "**/__tests__/**", "**/*.md"],
  "always": ["CHANGELOG.md"],
  "rules": [
    { "id": "api", "code": ["api/routes/**"], "docs": ["docs/API.md"], "why": "requests the server accepts were added / changed / removed" },
    { "id": "db", "code": ["supabase/migrations/**"], "docs": ["docs/DATA_MODEL.md", "docs/DATABASE_CHANGES.md"] },
    { "id": "arch", "code": ["src/**"], "ignore": ["src/components/ui/**"], "docs": ["docs/ARCHITECTURE.md"] }
  ],
  "stamp": { "pattern": "Last updated: (\\d{4}-\\d{2}-\\d{2})", "format": "auto", "files": ["docs/**"] },
  "gitHook": "pre-push",
  "checkLinks": true,
  "skipEnv": "DOCS_SKIP",
  "hooks": { "stop": "block" }
}
```

## Fields

| Field | Required | Default | Meaning |
|---|---|---|---|
| `rules` | recommended | `[]` | List of rules. Each rule: `id` (short name), `code` (globs for a code area), `docs` (changing **any one** of these files is enough), `why` (reason, shown on failure), `ignore` (globs excluded for this rule only) |
| `always` | no | `[]` | If any code file changed ⇒ these files must change too (usually `CHANGELOG.md`) |
| `code` | no | `["**/*"]` | Which files count as code. Files that don't match trigger no rule |
| `docs` | no | `["**/*.md","docs/**"]` | Which files count as docs (never counted as code) |
| `ignore` | no | tests, specs, `__tests__`, `.md` | Excluded from "code": changing these files does not require docs |
| `stamp.pattern` | no | — | Regex with **one capture group** for the date. Accepted dates: `YYYY-MM-DD`, `DD/MM/YYYY`, `DD.MM.YYYY`, `YYYY/MM/DD`. A just-edited doc whose line matches but has a date other than today ⇒ fails, unless the date is the day the file was last written (a doc dated and saved before midnight passes in a session that runs on). Example for `cập nhật 28/11/2026`: `"cập nhật (\\d{1,2}/\\d{1,2}/\\d{4})"` |
| `stamp.format` | no | `auto` | `auto` (ISO, otherwise day-first) · `DD/MM/YYYY` · `MM/DD/YYYY` (US) · `YYYY-MM-DD` |
| `gitHook` | no | `pre-push` | Git hook installed by `--install-hook`: `pre-push` checks the whole branch at push time · `pre-commit` checks every commit · `off` |
| `stamp.files` | no | all docs | Only check the date line in these files |
| `stamp.timeZone` | no | local time | IANA zone that decides which day is "today", e.g. `Asia/Ho_Chi_Minh` when CI runs in UTC but docs are dated in Vietnam time. The `DOCS_TZ` environment variable does the same |
| `checkLinks` | no | `true` | Warns (does not block) on broken relative links in just-edited `.md` files |
| `skipEnv` | no | `DOCS_SKIP` | Name of the environment variable used to skip the gate with a reason |
| `hooks.stop` | no | `block` | `block` stops Claude once · `warn` only prints a warning · `off` disables the Stop hook |
| `handoff` | no | — | Where the handoff is read; the SessionStart hook reminds Claude to read it |
| `language` | no | `en` | Language the skills write docs in (for example `"vi"`). If the repo's existing docs already use another language, the skills follow that |
| `tier` | no | — | Note for the `docs-kit` / `docs` skills (the tier chosen) |

## Glob

`**` matches any number of directory levels, `*` matches within one level, `?` one character, `{a,b}` either of two. A path with no wildcard matches that file, and everything inside it if it is a directory (`supabase/migrations` = `supabase/migrations/**`). Paths are relative to the repo root and use `/`.

## Writing good rules

- **One rule per area with a clear owner doc.** Routes ⇒ API; migrations ⇒ DATA_MODEL; deploy / cron ⇒ SYSTEM_DESIGN / RUNBOOK; scripts / manifest ⇒ COMMANDS.
- **Don't force every UI change to touch docs.** Exclude shared components, styles and icons with `ignore`; otherwise the gate becomes annoying and everyone gets used to `DOCS_SKIP`.
- **Test each rule with a real file** after writing it: `node scripts/docs-gate.mjs --files api/routes/users.ts`. A mistyped glob makes the rule die silently.
- Adding a new code directory ⇒ add a rule in the same commit.
