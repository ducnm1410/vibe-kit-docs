# Architecture

> Last updated: {{YYYY-MM-DD}}
> How the CODE is split. The running system is in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md), reasons are in [DECISIONS.md](DECISIONS.md).

## Modules

```mermaid
flowchart LR
  UI[{{UI}}] --> API[{{Server}}]
  API --> DB[({{Database}})]
  API --> EXT[{{External service}}]
```

| Module | Directory | Responsibility | May depend on |
|---|---|---|---|
| {{UI}} | `{{src/}}` | {{…}} | {{shared/}} |
| {{Server}} | `{{api/}}` | {{…}} | {{shared/, lib/}} |
| {{Shared}} | `{{shared/}}` | {{…}} | nothing |

**Boundaries:** {{e.g. the client never imports server code; guarded by test X}}

## Permissions

| Layer | Checked in | Rule |
|---|---|---|
| {{Sign-in}} | `{{file}}` | {{…}} |
| {{Per-object access}} | `{{file}}` | {{…}} |

## Main flows

### {{Flow name}}

1. {{3–7 steps through the modules (what the user sees is in docs/flows/; link it); a Mermaid diagram when the steps branch}}
