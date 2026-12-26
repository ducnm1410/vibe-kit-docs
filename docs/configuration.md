# `.docs-kit.json`: the code ⇒ docs mapping table

> Last updated: 2026-12-26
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
    { "id": "arch", "code": ["src/**"], "ignore": ["src/components/ui/**"], "docs": ["docs/ARCHITECTURE.md"], "level": "warn" },
    { "id": "flow-export", "code": ["src/pages/export/**", "api/routes/export.ts"], "docs": ["docs/flows/export.md"], "level": "warn" }
  ],
  "flows": { "dir": "docs/flows", "page": "docs/flows/index.html", "entry": ["src/pages/**", "api/routes/**"] },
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
| `rules` | recommended | `[]` | Which docs follow which code; see [Rule fields](#rule-fields) |
| `flows` | no | off | Turns on the flow-doc hooks; see [Flows](#flows) |
| `always` | no | `[]` | If any code file changed ⇒ these files must change too (usually `CHANGELOG.md`) |
| `code` | no | `["**/*"]` | Which files count as code. Files that don't match trigger no rule |
| `docs` | no | `["**/*.md","docs/**"]` | Which files count as docs (never counted as code) |
| `ignore` | no | tests, specs, `__tests__`, `.md` | Excluded from "code": changing these files does not require docs |
| `stamp.pattern` | no | — | Regex with **one capture group** for the date; see [Date line](#date-line) |
| `stamp.format` | no | `auto` | `auto` (ISO, otherwise day-first) · `DD/MM/YYYY` · `MM/DD/YYYY` (US) · `YYYY-MM-DD` |
| `gitHook` | no | `pre-push` | Git hook installed by `--install-hook`: `pre-push` checks the whole branch at push time · `pre-commit` checks every commit · `off` |
| `stamp.files` | no | all docs | Only check the date line in these files |
| `stamp.timeZone` | no | local time | IANA zone that decides which day is "today", e.g. `Asia/Ho_Chi_Minh` when CI runs in UTC but docs are dated in Vietnam time. The `DOCS_TZ` environment variable does the same |
| `checkLinks` | no | `true` | Warns (does not block) on broken relative links in just-edited `.md` files |
| `shape` | no | on | Warnings about long or mixed docs; `false` turns them off; see [Shape](#shape) |
| `skipEnv` | no | `DOCS_SKIP` | Name of the environment variable used to skip the gate with a reason |
| `hooks.stop` | no | `block` | `block` stops Claude once · `warn` only prints a warning · `off` disables the Stop hook |
| `handoff` | no | — | Where the handoff is read; the SessionStart hook reminds Claude to read it |
| `language` | no | `en` | Language the skills write docs in (for example `"vi"`). If the repo's existing docs already use another language, the skills follow that |
| `tier` | no | — | Note for the `docs-kit` / `docs` skills (the tier chosen) |

### Rule fields

- `id`: short name. `why`: the reason, shown on failure.
- `code`: globs for a code area. `ignore`: globs excluded for this rule only.
- `docs`: changing **any one** of these files is enough.
- `level`: `warn` reminds instead of blocking.

### Flows

- `flows.dir`: where flow docs live (default `docs/flows`). `README.md` and files starting with `_` are not flows.
- `flows.page`: the [HTML page](docs-kit.md#the-page-people-read) built from the flow docs, usually `docs/flows/index.html`. The Claude Code hooks keep it current, and the gate warns when it is behind. Without this field no page is built automatically.
- `flows.entry`: globs of files where a feature starts (screens, routes, jobs, webhooks). A new file there without a flow doc makes the Stop hook ask once.
- Each flow has its own rule: its code ⇒ its file, with `"level": "warn"`. The git gate only reminds; the Stop hook asks Claude once per turn. Do not add a flow file to another rule's `docs`, because one changed doc is enough to pass a rule.
- `flows.stop`: `block`, `warn` or `off` for the flow questions only; default: same as `hooks.stop`. `hooks.stop: "off"` turns off both.

Without `flows` the hooks behave as if flow docs did not exist. What they do: [hooks.md](hooks.md#flow-docs).

### Date line

Accepted dates: `YYYY-MM-DD`, `DD/MM/YYYY`, `DD.MM.YYYY`, `YYYY/MM/DD`. For `cập nhật 28/11/2026` use `"cập nhật (\\d{1,2}/\\d{1,2}/\\d{4})"`.

A just-edited doc fails when its date is neither today nor the day the file was last written. So a doc saved before midnight still passes in a session that runs on.

### Shape

An object changes the limits: `maxLine` (500), `maxCell` (200), `maxLines` (500, `false` for no mark), `longOk` (docs that are long for a good reason), `reference` (lookup docs whose length is never marked), `logs` (globs of docs that may carry dates), `ignore` (globs not checked). A list you give replaces the default list. What each check means: [docs-gate.md](docs-gate.md#shape-short-docs-each-with-its-own-content).

## Glob

`**` matches any number of directory levels, `*` matches within one level, `?` one character, `{a,b}` either of two. A path with no wildcard matches that file, and everything inside it if it is a directory (`supabase/migrations` = `supabase/migrations/**`). Paths are relative to the repo root and use `/`.

## Writing good rules

- **One rule per area with a clear owner doc.** Routes ⇒ API; migrations ⇒ DATA_MODEL; deploy / cron ⇒ SYSTEM_DESIGN / RUNBOOK; scripts / manifest ⇒ COMMANDS.
- **Broad rules remind, precise rules block.** `src/**` ⇒ ARCHITECTURE gets `"level": "warn"`: most such changes leave the doc true, and a block only breeds filler text.
- **Don't force every UI change to touch docs.** Exclude shared components, styles and icons with `ignore`; otherwise the gate becomes annoying and everyone gets used to `DOCS_SKIP`.
- **Test each rule with a real file** after writing it: `node scripts/docs-gate.mjs --files api/routes/users.ts`. A mistyped glob makes the rule die silently.
- Adding a new code directory ⇒ add a rule in the same commit.
