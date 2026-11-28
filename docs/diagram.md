# diagram: static diagrams for documentation

> Last updated: 2026-11-28

Draws diagrams as self-contained HTML files (SVG inside) that can be exported to PNG / SVG / PDF, for embedding in docs, READMEs and slides. Unlike `code-map`: diagrams here are drawn on purpose for the reader, do not scan code by themselves, and are not interactive.

## Calling it

```
/vibe-kit:diagram draw the system architecture: web → API → Supabase, BigQuery
/vibe-kit:diagram sequence diagram of the create-campaign flow
/vibe-kit:export-diagram docs/diagrams/architecture.html png
/vibe-kit:import-mermaid docs/flow.mmd
```

## Diagram types

50+ types, including: architecture (and before/after architecture) · flowchart · sequence · state machine · ER / DB schema · timeline · Gantt · swimlane · org chart · tree · quadrant · radar · Sankey · Venn · pyramid / funnel · treemap · heatmap · bar / line / scatter / box plot · user journey · service blueprint · deployment · Wardley map · fishbone · kanban · event modeling. The full list is in `skills/diagram/SKILL.md`.

## Companion commands

| Command | What it does |
|---|---|
| `/vibe-kit:export-diagram <file.html> [png\|pdf\|svg]` | Exports to an image / PDF (needs Python 3) |
| `/vibe-kit:import-drawio` · `import-mermaid` · `import-excalidraw` · `import-plantuml` | Converts an existing diagram to the same skin |
| `/vibe-kit:diagram-profile [list\|save\|load\|use]` | Manages skins (colors, fonts) |
| `/vibe-kit:diagram-doctor` | Checks the setup and skins |

## Skins (profiles)

- The first time it is used in a project, the skill asks you to tune the skin (brand colors, fonts) instead of using the default.
- Skins are stored at `~/.vibe-kit/diagram/profiles/<name>.md`. A project picks a skin with a `.diagram` file at the repo root containing `profile: <name>`.
- **A skin that belongs to one repo** (a company or client brand): save it with `/vibe-kit:diagram-profile save repo`. It is written to `.diagram-profile.md` in that repo, and `.diagram` gets `profile: repo`. Commit both; every clone draws in that skin, and the skin never reaches your other projects or the plugin.
- **Backward compatibility:** it still reads the `.diagram-design` file and old skins in `~/.diagram-design/profiles/` (read-only; saving writes to the new location).

## Vietnamese

Labels are written in your language. Some default fonts (Geist, Instrument Serif) lack Vietnamese diacritics, so the skill uses the fallback chain Geist → Be Vietnam Pro → Inter. Details in `skills/diagram/references/style-guide.md`.
