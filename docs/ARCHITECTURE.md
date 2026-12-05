# Zendesk Exporter — Architecture

Diagrams of the current codebase (verified 2026-12-01). For module details, env vars and conventions see [AGENTS.md](../AGENTS.md). For upstream API behavior see [ZENDESK_API.md](ZENDESK_API.md). For bugs and gaps see [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## System overview

```mermaid
flowchart TD
  main["index.ts main()"] -->|argv[0] == report| cli["cli/args.ts parseReportArgs + resolveReportConfig"]
  main -->|otherwise| env["config/env.ts loadConfig"]
  cli --> orch["services/report-orchestrator.ts runExport"]
  env --> orch
  orch -->|full / compact| users[runUserExport]
  orch -->|tickets| tickets[runTicketExport]
  orch -->|report| report[runReportExport]

  users --> uc["ZendeskClient\nGET /users.json"]
  users -->|compact| oc["OrganizationClient\nGET /organizations/show_many"]
  users --> csvU["CSVExporter exportToCSV / exportCompactToCSV"]

  tickets --> flLoad["failure-log loadFailureLog"]
  tickets --> tc["ZendeskTicketClient\nGET /incremental/tickets/cursor.json"]
  tickets -->|csv| ul["UserLookupClient\nGET /users/show_many"]
  tickets --> outT["CSVExporter.exportTicketsToCSV | JSONExporter.exportTicketsToJSON"]
  tickets --> art["writeFailureLog / archiveFailureLog / writeSummary"]

  report --> se["ZendeskSearchExportClient\nGET /search/export"]
  report -->|tickets csv| ul
  report --> outR["CSVExporter | JSONExporter"]
```

## Layers

```
┌──────────────────────────────────────────────────────────────┐
│ Entry       src/index.ts  (dotenv, exit codes 0/1)           │
├──────────────────────────────────────────────────────────────┤
│ Config      src/cli/args.ts (report)   src/config/env.ts      │
├──────────────────────────────────────────────────────────────┤
│ Orchestrate src/services/report-orchestrator.ts              │
├───────────────────────────────┬──────────────────────────────┤
│ HTTP clients (no fs)          │ Writers (no HTTP)            │
│  zendesk-client               │  csv-exporter                │
│  organization-client          │  json-exporter               │
│  ticket-client                │  failure-log                 │
│  search-export-client         │  summary-reporter            │
│  user-lookup-client           │                              │
├───────────────────────────────┴──────────────────────────────┤
│ Shared      src/types/zendesk.ts  src/utils/auth.ts  logger.ts│
└──────────────────────────────────────────────────────────────┘
```

## Ticket run lifecycle (EXPORT_MODE=tickets)

```
loadFailureLog(format, filters) ── found? ──▶ resume cursor
        │
        ▼
fetchIncrementalTickets(cursor | start_time) ─▶ tickets[], lastCursor, endOfStream
        │   (status / end-date filters applied in memory per page)
        ▼
csv: fetchUsersByIds(requester+assignee) ─▶ exportTicketsToCSV
json: exportTicketsToJSON
        │  → TicketWriteResult { writtenCount, failedTicketIds }
        ▼
failed > 0 || !endOfStream ? writeFailureLog(lastCursor, failedIds)
            : prior log ? archiveFailureLog(prior)
        ▼
writeSummary (always)
```

Artifacts are named `tickets-{failure|summary}-{format}-{startDate|none}--{endDate|current}--{status|all}-{iso-timestamp}-{uuid}.json`. The newest matching failure log (lexicographic sort) is the one that gets resumed.

## Zendesk API surfaces

| Mode | Endpoint(s) | Pagination |
| ---- | ----------- | ---------- |
| Users full/compact | `GET /api/v2/users.json?page[size]=100`, `GET /api/v2/organizations/show_many.json?ids=` | cursor `links.next` / batches of 100 |
| Tickets | `GET /api/v2/incremental/tickets/cursor.json`, `GET /api/v2/users/show_many.json?ids=` | incremental cursor: `after_url` until `end_of_stream` / batches of 100 |
| Report | `GET /api/v2/search/export?filter[type]=user|ticket&page[size]=100&query=` | cursor while `meta.has_more` |

All clients authenticate with `createAuthHeader` (`Basic base64(email/token:api_token)`).

## Error handling

Each client has its own copy of `fetchWithRetry`. It makes 3 attempts. A 429 waits `Retry-After` (default 60 s). 401/403/404 throw non-retryable errors that are recognized by message substring. Everything else backs off 1 s, then 2 s. List, incremental, and search clients propagate errors, and `main` logs them and exits 1. Lookup clients (organizations, users) warn and continue.

## Test architecture

Vitest with `globalThis.fetch` mocked. The tests make no live Zendesk calls. Orchestrator and integration tests write real files, to temp dirs or to files they clean up afterwards.

| Area | Test file |
| ---- | --------- |
| Auth / Logger / Config | `tests/unit/auth.test.ts`, `logger.test.ts`, `config.test.ts` |
| CLI | `tests/unit/cli-args.test.ts` |
| Orchestrator (tickets + report flows, failure log, summary) | `tests/unit/report-orchestrator.test.ts` |
| Clients | `zendesk-client`, `organization-client`, `zendesk-ticket-client`, `search-export-client`, `user-lookup-client` `.test.ts` |
| CSV exporter | `tests/unit/csv-exporter.test.ts` |
| User export end-to-end (mocked HTTP) | `tests/integration/export.test.ts` |

Last verified: **82 tests, 12 files** (`bun run test:run`, 2026-12-01).

## Security

- Credentials live in `.env` (gitignored). Use `.env.example` as the template.
- HTTPS only, and tokens are never logged.
- Exported files contain customer PII. `*.csv`, `logs/` and `reports/` are gitignored.
