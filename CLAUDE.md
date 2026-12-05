# CLAUDE.md

Guidance for Claude Code ([claude.ai/code](https://claude.ai/code)) when working in this repository.

**Start here: [AGENTS.md](AGENTS.md).** It is the canonical reference for architecture, export modes, environment variables, output contracts, and conventions. This file only keeps the essentials.

## What this project does

A Bun + TypeScript CLI that reads data from Zendesk Support (it never writes to Zendesk). It has four modes:

- **Users full**: `EXPORT_MODE=full`. All user fields to CSV.
- **Users compact**: `EXPORT_MODE=compact`. 11 CSV columns, with organization names resolved.
- **Tickets**: `EXPORT_MODE=tickets`. Uses the incremental Tickets API and writes CSV or JSON, plus failure logs and run summaries.
- **Report**: `bun run cli -- report ...`. Uses Search Export for an exact `created`/`updated` date range. Writes users as CSV, or tickets as CSV or JSON.

## Commands

```bash
bun start              # Run exporter (env-driven)
bun run cli -- report --type tickets --from 2024-01-01 --to 2024-02-01 --date-field created
bun dev                # Watch mode
bun test               # Vitest watch (npm script, not bun:test)
bun run test:run       # CI-style single run
bun test:coverage      # Coverage
bun run type-check     # tsc --noEmit
bun run build:all      # Standalone binaries into dist/
```

## Before you change code

- Read [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md). KI-2 to KI-4 cover ticket resume and failure-log gaps.
- Before touching HTTP clients, read [docs/ZENDESK_API.md](docs/ZENDESK_API.md).
- Keep `.ts` extensions in imports. New files start with two `// ABOUTME:` lines.

## Configuration

Copy [.env.example](.env.example) to `.env`. Three keys are required: `ZENDESK_SUBDOMAIN`, `ZENDESK_EMAIL`, `ZENDESK_API_TOKEN`. Every variable is documented in [AGENTS.md](AGENTS.md#environment-variables). Never commit `.env` or exported files (they contain PII).

## Further reading

| Doc | Use |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Modules, flows, env matrix, output formats, tests, pitfalls |
| [docs/ZENDESK_API.md](docs/ZENDESK_API.md) | Zendesk endpoints, pagination, rate limits, auth, compared against the code |
| [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md) | Verified bugs and gaps, by severity |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Diagrams and API surfaces |
| [docs/PROJECT_SUMMARY.md](docs/PROJECT_SUMMARY.md) | Repo tree and stats |
| [README.md](README.md) | User-facing documentation |
