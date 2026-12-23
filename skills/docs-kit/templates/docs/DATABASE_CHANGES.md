# Database change log

> Last updated: {{YYYY-MM-DD}}
> One row per migration file. Current tables are in [DATA_MODEL.md](DATA_MODEL.md).

## Rules

- Every DB change goes through a file in `{{migrations/}}` — no hand edits on the console without a file.
- **Additive** changes only where possible; dropping a column / table needs a row in DECISIONS.
- {{Is the DB shared with other apps? Is there a test environment?}}

## Log

| File | Status | Content |
|---|---|---|
| `{{YYYYMMDD_name.sql}}` | ✅ run {{dd.mm}} ({{who}}, {{environment}}) / ⏳ not run | {{one phrase: which table / column}} |
