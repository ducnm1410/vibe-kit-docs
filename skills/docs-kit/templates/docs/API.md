# API

> Last updated: {{YYYY-MM-DD}}
> EVERY request the server accepts. Adding / changing / removing a route ⇒ update this file in the same commit (the docs gate checks).

## Conventions

- **Base:** `{{/api}}` · **Format:** JSON
- **Authentication:** {{Bearer token / session cookie}} — missing ⇒ `401`
- **Authorization:** {{…}} — insufficient permission ⇒ `403`
- **Errors:** `{ "error": "<code>", "message": "<human-readable sentence>" }`
- **Pagination:** {{`?limit&cursor`}} · **Rate limit:** {{…}}

## Overview

| Group | Route count | File |
|---|---|---|
| {{…}} | {{n}} | `{{api/routes/x.ts}}` |

## {{Group 1}}

### `{{GET}} {{/api/resource}}`

{{One sentence: what it does for the caller. State clearly if it WRITES real data / calls an external service.}}

| | |
|---|---|
| Permission | {{…}} |
| Parameters | `{{name}}` ({{type, required}}) — {{meaning}} |
| Returns | `{{ shape }}` |
| Errors | `400` {{…}} · `404` {{…}} |
| Used by | {{screen / script}} |
