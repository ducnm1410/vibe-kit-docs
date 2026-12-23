# System design

> Last updated: {{YYYY-MM-DD}}
> How the system RUNS. Code structure is in [ARCHITECTURE.md](ARCHITECTURE.md), deploy steps are in [RUNBOOK.md](RUNBOOK.md).

## Infrastructure

| Component | Runs on | Role | Config |
|---|---|---|---|
| {{Web / API}} | {{Railway / Vercel / VM}} | {{…}} | `{{config file}}` |
| {{Database}} | {{Supabase / RDS}} | {{…}} | {{…}} |

**Environments:** {{dev / staging / production, and which share data}}

## External services

| Service | Used for | Authentication | Limit | On failure |
|---|---|---|---|---|
| {{…}} | {{…}} | {{OAuth / key}} | {{…}} | {{retry / skip / alert}} |

## Data flow

```mermaid
flowchart LR
  SRC[{{Source}}] --> JOB[{{Job / pipeline}}] --> STORE[({{Store}})] --> READ[{{Who reads it}}]
```

## Background jobs

| Job | Schedule | What it does | Safe to re-run? |
|---|---|---|---|
| {{…}} | {{cron, timezone}} | {{…}} | {{yes / no}} |

## Cache and limits

- {{What is cached, for how long, how stale it can be}}
- {{Known limits: record count, file size, duration}}
- {{What happens when a token expires or a job dies midway}}
