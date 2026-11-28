# Architecture

> Last updated: {{YYYY-MM-DD}}
> CODE structure: blocks, boundaries, dependencies, permissions. The running system (infrastructure, jobs) is in [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md).

## 1. Problem

{{What the project solves, for whom; how users coped before it existed.}}

## 2. Architecture principles

{{3–5 principles that drive every choice below. Examples: "read from the warehouse, write through the platform API", "every rule shared by client+server lives in shared/".}}

1. **{{Principle}}** — {{why}}

## 3. Block diagram

{{Mermaid diagram of the real modules. Keep it small enough to stay correct.}}

```mermaid
flowchart LR
  UI[{{UI}}] --> API[{{Server}}]
  API --> DB[({{Database}})]
  API --> EXT[{{External service}}]
```

## 4. Blocks

| Block | Directory | Responsibility | Allowed to depend on |
|---|---|---|---|
| {{UI}} | `{{src/}}` | {{…}} | {{shared/}} |
| {{Server}} | `{{api/}}` | {{…}} | {{shared/, lib/}} |
| {{Shared}} | `{{shared/}}` | {{…}} | nothing |

### Mandatory boundaries

- {{Example: the client does not import server code; guard: test X}}

## 5. Permissions

| Layer | Checked where | Rule |
|---|---|---|
| Sign-in | `{{file}}` | {{…}} |
| Per-object access (project / organization) | `{{file}}` | {{…}} |
| Feature access | `{{file}}` | {{…}} |

## 6. Main flows

{{Each flow 3–7 steps, from the user action to the final effect. Add a Mermaid `sequenceDiagram` or `flowchart` under a flow only when the steps are hard to follow in text.}}

### 6.1 {{Flow name}}

1. {{…}}

## 7. Screens / entry points

| Screen / entry point | File | Which blocks it uses |
|---|---|---|
| {{…}} | `{{…}}` | {{…}} |
