# {{PROJECT_NAME}} documentation

> Last updated: {{YYYY-MM-DD}}
> Index of all docs. Docs describe the CURRENT STATE; work not yet done lives in EXECUTION_PLAN / specs.

| Doc | Answers the question | Update when |
|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Which blocks exist, boundaries, who depends on whom | Adding / splitting / merging modules, changing permissions |
| [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) | How the system runs: infrastructure, background jobs, data flow | Changing infrastructure, jobs, pipelines, cache, external services |
| [API.md](API.md) | Which requests the server accepts | Adding / changing / removing routes, changing parameters / permissions / errors |
| [DATA_MODEL.md](DATA_MODEL.md) | What shape the data has (current state) | Changing tables / columns / relationships |
| [DATABASE_CHANGES.md](DATABASE_CHANGES.md) | What changed in the DB, whether it has run (history) | Every new migration file |
| [DECISIONS.md](DECISIONS.md) | Why it was chosen this way | New decision or reversing one |
| [RUNBOOK.md](RUNBOOK.md) | Deployment, monitoring, incident handling | Changing how you deploy, alerts, new incidents |
| [COMMANDS.md](COMMANDS.md) | Every command, which ones write real data | Adding / changing scripts |
| [EXECUTION_PLAN.md](EXECUTION_PLAN.md) | What is in progress, how far along | Starting / finishing a task |
| [HANDOFF_LOG.md](HANDOFF_LOG.md) | What earlier sessions did | Every handoff |
| [specs/](specs/) | Detailed design for each big task | Before coding a big task |

Interactive code map: `codemap/` (run `/vibe-kit:code-map`, not committed).

Diagrams live inside the docs as Mermaid blocks (rendered by GitHub and most editors), next to the text they illustrate.
