# Data model

> Last updated: {{YYYY-MM-DD}}
> CURRENT STATE of the data. Change history is in [DATABASE_CHANGES.md](DATABASE_CHANGES.md).

## Relationship diagram

```mermaid
erDiagram
  {{TABLE_A}} ||--o{ {{TABLE_B}} : "{{relationship}}"
```

## Tables

### `{{table_name}}`

{{One sentence: what the table holds, who writes it, who reads it.}}

<!-- Columns whose name says it all (id, created_at) can be left out. -->
| Column | Type | Meaning | Notes |
|---|---|---|---|
| `{{column}}` | {{…}} | {{business meaning}} | {{nullable? default? FK?}} |

**Indexes:** {{…}} · **Access control (RLS / policy):** {{…}} · **Reference data:** {{…}}

## Analytics store / aggregate tables (if any)

| Table / view | Source | Refresh | Key |
|---|---|---|---|
| {{…}} | {{…}} | {{…}} | {{…}} |
