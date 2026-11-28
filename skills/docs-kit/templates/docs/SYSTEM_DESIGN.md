# System design

> Last updated: {{YYYY-MM-DD}}
> The system AT RUNTIME: infrastructure, services, background jobs, data flow, fault tolerance. Code structure is in [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Infrastructure

| Component | Runs on | Role | Config |
|---|---|---|---|
| {{Web/API}} | {{Railway / Vercel / VM}} | {{…}} | `{{config file}}` |
| {{Database}} | {{Supabase / RDS}} | {{…}} | {{…}} |
| {{Background job / cron}} | {{…}} | {{…}} | {{schedule}} |

**Environments:** {{dev / staging / production — which shares data with which}}

## 2. External services

| Service | Used for | Authentication | Rate limit / quota | On failure |
|---|---|---|---|---|
| {{…}} | {{…}} | {{OAuth / key}} | {{…}} | {{retry / skip / alert}} |

## 3. Data flow

{{Where data comes from → which steps it passes through → where it lives → who reads it. Include a Mermaid `flowchart` of the data flow.}}

```mermaid
flowchart LR
  SRC[{{Source}}] --> JOB[{{Job / pipeline}}] --> STORE[({{Store}})] --> READ[{{Who reads it}}]
```

## 4. Background jobs and schedules

| Job | Schedule | What it does | Log / monitoring | Safe to re-run? |
|---|---|---|---|---|
| {{…}} | {{cron, timezone}} | {{…}} | {{…}} | {{yes / no}} |

## 5. Cache and consistency

{{What is cached, for how long, when it refreshes; how stale the data can be (D-1?).}}

## 6. Fault tolerance and limits

- {{Token expiry, external API down, job dies midway — what the system does}}
- {{Known limits: record count, file size, duration}}

## 7. Operational security

- {{Where secrets live, what is encrypted, who can access production}}
