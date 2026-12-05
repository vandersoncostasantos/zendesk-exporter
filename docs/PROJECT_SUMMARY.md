# Zendesk Exporter — Project summary

A snapshot of the repository as of 2026-12-01. The authoritative module, env and convention reference is [AGENTS.md](../AGENTS.md).

## Features

- **User export (full).** All main Zendesk user fields go to CSV (36 columns, UTF-8 BOM).
- **User export (compact).** An 11-column CSV. Organization names are resolved via `organizations/show_many`.
- **Ticket export (incremental).** Uses the cursor-based incremental API and outputs CSV (with requester/assignee name and email lookup) or JSON. Optional status and date filters are applied client-side. Each run writes a failure log for resume and a JSON summary.
- **Date-range reports (CLI `report`).** Uses Search Export (`/search/export`) to produce users or tickets by `created`/`updated` between two dates, as CSV or JSON (JSON for tickets only).
- **Resilience.** Handles 429 `Retry-After`, retries transient errors 3 times, and fails fast with clear messages on 401/403/404.
- **Distribution.** `bun build --compile` produces standalone binaries for Linux, Windows and macOS (arm64/x64).

## Project structure

```
zendesk-exporter/
├── src/
│   ├── index.ts                     # main: dotenv, config source, exit codes
│   ├── cli/args.ts                  # commander "report" command
│   ├── config/env.ts                # EXPORT_MODE / TICKET_* env config
│   ├── services/
│   │   ├── report-orchestrator.ts   # runExport + the three flows
│   │   ├── zendesk-client.ts        # users list
│   │   ├── organization-client.ts   # organizations show_many
│   │   ├── ticket-client.ts         # incremental tickets, tickets show_many
│   │   ├── search-export-client.ts  # search/export for reports
│   │   ├── user-lookup-client.ts    # users show_many for ticket CSV
│   │   ├── csv-exporter.ts
│   │   ├── json-exporter.ts
│   │   ├── failure-log.ts
│   │   └── summary-reporter.ts
│   ├── types/zendesk.ts
│   └── utils/{auth.ts, logger.ts}
├── tests/
│   ├── unit/        # 11 files
│   └── integration/export.test.ts
├── docs/
│   ├── ARCHITECTURE.md   ZENDESK_API.md   KNOWN_ISSUES.md
│   ├── PROJECT_SUMMARY.md   QUICK_START.md
│   └── guia-do-usuario.md (+ .pdf)   # Portuguese end-user guide
├── AGENTS.md  CLAUDE.md  README.md  LICENSE
├── .env.example  package.json  bun.lock  tsconfig.json  vitest.config.ts
```

## Size

- `src/`: about 2,620 lines across 16 files.
- `tests/`: about 3,130 lines across 12 files.

## Dependencies

- **Runtime:** `commander`, `dotenv`, `fast-csv` (the code imports `@fast-csv/format`; see KNOWN_ISSUES KI-11)
- **Dev:** `vitest`, `@vitest/ui`, `@vitest/coverage-v8`, `@types/bun`, and `typescript` (as a peer dependency)

## Scripts

| Command | Purpose |
| ------- | ------- |
| `bun start` / `bun run cli -- report …` | Run the exporter (env mode / report mode) |
| `bun dev` | Watch mode |
| `bun test` | Vitest in watch mode |
| `bun run test:run` | Single test run (82 tests, 12 files) |
| `bun test:ui` / `bun test:coverage` | Vitest UI / coverage |
| `bun run type-check` | `tsc --noEmit` |
| `bun run build:all` | Standalone binaries into `dist/` |
