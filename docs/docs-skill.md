# docs: write, update and audit individual docs

> Last updated: 2026-12-26

`/vibe-kit:docs [init|update|readme|audit|refactor|flow <feature>] [--auto|--dry-run]`. With no mode: no CLAUDE.md yet ⇒ `init`, otherwise ⇒ `update`.

| Mode | What it does | Writes files? |
|---|---|---|
| `init` | Builds CLAUDE.md, README and `docs/` from scratch for the repo's size. For the full set with the gate, use `docs-kit init` | yes (asks first if files already exist) |
| `update` | Finds docs that drifted from recent changes (default: current branch vs main) and fixes them; docs named in `.docs-kit.json` come first | yes (fixes clear errors directly, asks for new rules) |
| `readme` | Writes a new README or scores the existing one against a first-screen checklist | yes / no |
| `audit` | Reviews all docs: drift from code, dead links, redundant sections, contradictions in CLAUDE.md, suggests missing maps / diagrams | **no**, report only |
| `refactor` | Splits an overly long CLAUDE.md / AGENTS.md: asks about contradictions, flags redundant rules, moves area rules into `.claude/rules/` | yes |
| `refactor docs [path]` | Slims docs that grew long or mixed: checks each against the current code, shows a keep / fix / move / delete table, waits for your OK | yes |
| `flow <feature>` | Writes `docs/flows/<name>.md`, or answers "how does it work again" from it: what runs by itself, what you click, what is easy to get wrong. Checked against the code | yes (when writing, or when the page is wrong) |

## Rules the skill follows

- **Each doc holds only its own kind of content**, and an update replaces what is no longer true instead of adding a note. The table is in `skills/docs/rules/doc-types.md`.
- **The project's rules win.** Dated handoff blocks, the `Last updated` line, an overview file that deliberately repeats routes, a dated CHANGELOG / DECISIONS: the skill respects all of these and does not treat them as errors.
- **No accidental duplication.** A piece of information should have one owner; deliberate duplication needs a gate that keeps it in sync.
- **Area-specific rules must live in `.claude/rules/` with `paths:`**, because Claude Code only auto-loads `CLAUDE.md` and `.claude/rules/`. A file placed directly in `.claude/` is never read.
- CLAUDE.md ≤ 200 lines.
- Docs are written in English by default. Set `"language"` in `.docs-kit.json` (for example `"vi"`) to use another language; if the repo's existing docs already use another language, the skill follows that.

## `--auto`

Used when a hook or another skill calls `docs update` with nobody there to review. It adds 4 guardrails: a line limit on the hot path, a rule may only be added after being repeated ≥ 2 times, a ledger of removed rules, and a self-rated confidence of ≥ 90% before writing.
