# API

> Last updated: {{YYYY-MM-DD}}
> Every request the server accepts: what the caller needs to know, not how the handler works.

## Conventions

- **Base:** `{{/api}}` · **Format:** JSON
- **Authentication:** {{Bearer token / session cookie}} — missing ⇒ `401`
- **Authorization:** {{…}} — insufficient permission ⇒ `403`
- **Errors:** `{ "error": "<code>", "message": "<human-readable sentence>" }`
- **Pagination:** {{`?limit&cursor`}} · **Rate limit:** {{…}}

## Overview

<!-- The repo already has an OpenAPI file or generated reference: link it here, keep Conventions, and drop the tables below. -->

| Group | File |
|---|---|
| {{…}} | `{{api/routes/x.ts}}` |

## {{Group 1}}

| Route | What it does | Permission |
|---|---|---|
| `{{GET}} {{/api/resource}}` | {{One phrase; say so if it WRITES real data}} | {{…}} |

<!-- Add a block like this only for a route whose parameters, result or errors need explaining. -->
### `{{POST}} {{/api/resource}}`

- **Parameters:** `{{name}}` ({{type, required}}): {{meaning}}
- **Errors:** `{{409}}` {{when}} (common errors are under Conventions)

```http
{{POST}} {{/api/resource}}
{{{ "name": "Example" }}}

{{201}}
{{{ "id": "r_1", "name": "Example" }}}
```
