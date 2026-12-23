# Security

> Last updated: {{YYYY-MM-DD}}

## Reporting a vulnerability

Send privately to {{email / internal channel}} — do **not** open a public issue. Include: description, steps to reproduce, impact.

## Secrets and keys

- Never commit `.env`, keys, or tokens. The variable template is `.env.example` (names only, no values).
- {{Where production secrets are stored: Railway / Vercel / Vault …}}
- {{How to rotate keys when leaked}}

Who may do what: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#permissions).
