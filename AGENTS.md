# Zendesk Exporter — guide for coding agents

Read this file first. It is the canonical, code-verified reference for this repository. Companion docs:

| Doc | Read it when |
| --- | --- |
| [`docs/ZENDESK_API.md`](docs/ZENDESK_API.md) | You touch any HTTP client, pagination, rate limits, auth, or search queries. |
| [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) | Before changing ticket export, resume, retry, or report behavior. Lists verified bugs and gaps. |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | You want diagrams of the three export paths. |
| [`docs/PROJECT_SUMMARY.md`](docs/PROJECT_SUMMARY.md) | You want the file tree and inventory. |
| [`docs/QUICK_START.md`](docs/QUICK_START.md), [`README.md`](README.md) | Human onboarding / usage. |
| [`docs/guia-do-usuario.md`](docs/guia-do-usuario.md) (+ `.pdf`) | Portuguese end-user guide for the compiled binaries (non-technical audience). |

## 1. What this project is

A small **TypeScript CLI run by Bun** that pulls data out of a **Zendesk Support** account over the REST API (`https://{subdomain}.zendesk.com/api/v2`) and writes files:

| Mode | How it is triggered | Zendesk API used | Output |
| ---- | ------------------- | ---------------- | ------ |
| Users, full | `EXPORT_MODE=full` (default) | `GET /users.json` (cursor) | CSV, ~36 columns |
| Users, compact | `EXPORT_MODE=compact` | `GET /users.json` + `GET /organizations/show_many.json` | CSV, 11 columns incl. organization name |
| Tickets (incremental) | `EXPORT_MODE=tickets` | `GET /incremental/tickets/cursor.json` (+ `users/show_many` for CSV) | CSV or JSON, plus failure log and run summary JSON |
| Report (exact date range) | CLI: `report --type ... --from ... --to ... --date-field ...` | `GET /search/export` (+ `users/show_many` for ticket CSV) | Users CSV, tickets CSV or JSON |

It is **read-only** against Zendesk: no endpoint it calls mutates data.

Audience: support/ops people who need spreadsheets; the Portuguese user guide targets them. Distribution is via `bun build --compile` single-file binaries (`build:*` scripts → `dist/`).

## 2. Stack and commands

- Runtime: **Bun** (verified with 1.4.x). TypeScript runs directly; there is no build step for `bun start`.
- Deps: `commander` (CLI), `dotenv`, `fast-csv` (code imports `@fast-csv/format`, which is a transitive dep — see KNOWN_ISSUES).
- Tests: **Vitest** (not `bun:test`). `bun test` here runs the `test` script → `vitest` in watch mode.
- `tsconfig`: `strict`, `noEmit`, `allowImportingTsExtensions` → **imports must keep the `.ts` extension** (`import { X } from "./x.ts"`).

```bash
bun install
bun start                      # env-driven export (EXPORT_MODE)
bun run cli -- report --type tickets --from 2024-01-01 --to 2024-02-01 --date-field created --format json --output reports/t.json
bun dev                        # watch mode
bun run test:run               # single run (CI style) — 12 files / 82 tests passing as of 2026-12-01
bun run test:coverage
bun run type-check             # tsc --noEmit
bun run build:all              # standalone binaries in dist/
```

Definition of done for any change: `bun run test:run` and `bun run type-check` both clean, test output pristine.

## 3. Code map

```
src/
├── index.ts                      # main(): dotenv → build config (CLI or env) → runExport → exit 0/1
├── cli/args.ts                   # commander "report" command; resolveReportConfig(env, opts); isCliHelpError
├── config/env.ts                 # loadConfig(): EXPORT_MODE → UserExportConfig | TicketExportConfig
├── services/
│   ├── report-orchestrator.ts    # runExport dispatcher + runUserExport / runTicketExport / runReportExport
│   ├── zendesk-client.ts         # ZendeskClient.fetchAllUsers (cursor pagination)
│   ├── organization-client.ts    # OrganizationClient.fetchOrganizationsByIds → Map<id, name>
│   ├── ticket-client.ts          # ZendeskTicketClient.fetchIncrementalTickets, fetchTicketsByIds (unused in prod)
│   ├── search-export-client.ts   # ZendeskSearchExportClient.fetchReportResults
│   ├── user-lookup-client.ts     # UserLookupClient.fetchUsersByIds → Map<id, {name,email}>
│   ├── csv-exporter.ts           # CSVExporter: users full / compact, tickets
│   ├── json-exporter.ts          # JSONExporter: tickets
│   ├── failure-log.ts            # load / write / archive ticket failure logs (resume state)
│   └── summary-reporter.ts       # writeSummary: per-run ticket summary JSON
├── types/zendesk.ts              # API shapes + config discriminated union + output row types
└── utils/
    ├── auth.ts                   # createAuthHeader(email, token) → "Basic base64(email/token:token)"
    └── logger.ts                 # Logger: info/success/warn/error/progress/final/getElapsedTime
tests/
├── unit/*.test.ts                # one file per module (11 files)
└── integration/export.test.ts    # user full/compact end-to-end with mocked fetch, real fs
```

Layering is strict and one-directional: `index → cli/config → orchestrator → clients + exporters + failure-log/summary → types/utils`. Clients never touch the filesystem; exporters never do HTTP.

## 4. Configuration model

`ZendeskConfig` (in `types/zendesk.ts`) is a discriminated union on `exportMode`:

- `UserExportConfig` — `exportMode: "full" | "compact"`, `outputFile`.
- `TicketExportConfig` — `exportMode: "tickets"`, nested `ticket: TicketArtifactConfig` (format, output paths, dirs, `filters`).
- `ReportExportConfig` — `exportMode: "report"`, nested `report: ReportArtifactConfig` (type, format, outputPath, `filters: {startDate, endDate, dateField}`).

`index.ts` chooses the source: if `argv[2] === "report"` → `parseReportArgs` + `resolveReportConfig(process.env, ...)`; otherwise `loadConfig()` from env. **Report mode ignores `EXPORT_MODE` and all `TICKET_*` / `OUTPUT_FILE` vars.**

### Environment variables

| Variable | Used by | Default / rule |
| -------- | ------- | -------------- |
| `ZENDESK_SUBDOMAIN` | all | Required. Subdomain only (`acme`, not `https://acme.zendesk.com`). |
| `ZENDESK_EMAIL` | all | Required. |
| `ZENDESK_API_TOKEN` | all | Required. |
| `EXPORT_MODE` | env modes | `full` \| `compact` \| `tickets`, case-insensitive. Default `full`. Anything else throws. |
| `OUTPUT_FILE` | users | `users_export.csv` |
| `TICKET_EXPORT_FORMAT` | tickets | `csv` \| `json`, default `csv`. |
| `TICKET_OUTPUT_PATH` | tickets/csv | `tickets_export.csv` |
| `TICKET_JSON_OUTPUT_PATH` | tickets/json | `tickets_export.json` |
| `TICKET_FAILURE_LOG_DIR` | tickets | `logs/ticket-failures` |
| `TICKET_FAILURE_ARCHIVE_DIR` | tickets | `{TICKET_FAILURE_LOG_DIR}/archived` |
| `TICKET_SUMMARY_LOG_DIR` | tickets | `logs/ticket-summaries` |
| `TICKET_FILTER_START_DATE` | tickets | Optional ISO 8601 → incremental `start_time`. Default: now − 30 days. Clamped to now − 60 s. |
| `TICKET_FILTER_END_DATE` | tickets | Optional ISO 8601. Client-side: keeps tickets with `updated_at` (fallback `created_at`) ≤ end. |
| `TICKET_FILTER_STATUS` | tickets | Optional. Client-side, case-insensitive equality on `ticket.status`. |

### CLI (`report` command)

`--type users|tickets` (required), `--from <date>` / `--to <date>` (required, must pass `Date.parse`, but are sent **verbatim** to Zendesk), `--date-field created|updated` (required), `--format csv|json` (default `csv`; `json` + `users` throws), `--output <path>` (default `users_report.csv`, `tickets_report.csv`, or `tickets_report.json`). Commander runs with `exitOverride()`; `--help` surfaces as an error with `exitCode === 0`, which `isCliHelpError` turns into exit 0.

## 5. Flows (read `report-orchestrator.ts` alongside)

### Users (`runUserExport`)
1. `ZendeskClient.fetchAllUsers()` → follows `links.next` from `users.json?page[size]=100`, 100 ms between pages, all users kept in memory.
2. `compact` only: collect non-null `organization_id`s → `OrganizationClient.fetchOrganizationsByIds` (dedupe, batches of 100, **a failed batch is logged and skipped**, so names can be blank).
3. `CSVExporter.exportToCSV` (full) or `exportCompactToCSV`.

### Tickets (`runTicketExport`)
1. `loadFailureLog` — newest file in `failureLogDir` whose name starts with `tickets-failure-{format}-{signature}`; signature = `startDate|none -- endDate|current -- status|all`, lowercased and slugified. If found, its `cursor` becomes the resume cursor.
2. `ZendeskTicketClient.fetchIncrementalTickets({cursor, filters})` → `{tickets, lastCursor, endOfStream}`. First URL uses `start_time=<epoch>` or `cursor=<cursor>`; status/end-date filters applied per page in memory.
3. CSV: `UserLookupClient.fetchUsersByIds(requester_id + assignee_id)` then `exportTicketsToCSV(tickets, path, {usersById})`. JSON: `exportTicketsToJSON`. Both return `TicketWriteResult {writtenCount, failedTicketIds}`.
4. If `failedTicketIds.length > 0 || !endOfStream` → `writeFailureLog({cursor: lastCursor, ticketIds: failed})`. Else if a prior log existed → `archiveFailureLog` (rename into archive dir).
5. `writeSummary` always → `tickets-summary-{format}-{signature}-{timestamp}-{uuid}.json` with totals `{requested, succeeded, failed}`.

**Before changing this flow read [`docs/KNOWN_ISSUES.md`](docs/KNOWN_ISSUES.md) KI-2 to KI-4**: a stream error loses everything already fetched (no failure log), resume overwrites the output file, and failed IDs are never retried. KI-1 (wrong cursor-response shape) was fixed on 2026-12-01. Pagination follows the top-level `after_url` until `end_of_stream`.

### Reports (`runReportExport`)
1. `ZendeskSearchExportClient.fetchReportResults({type, filters})` → `GET /search/export?filter[type]=user|ticket&page[size]=100&query=<field>><from> <field><<to>`; loops while `meta.has_more && links.next`.
2. Users → `exportToCSV` (same full-user columns). Tickets → JSON, or CSV with user lookup as above.
3. No failure log, no summary, no resume.

## 6. Output formats (contract — downstream spreadsheets depend on these)

- All CSVs are written with a **UTF-8 BOM** (`writeBOM: true`), headers on, via `@fast-csv/format`. Rows are buffered in memory and written once with `writeFileSync`; parent directories are created.
- **Users full** (`flattenUser`): `id, name, email, role, active, verified, suspended, chat_only, organization_id, default_group_id, locale, locale_id, time_zone, phone, shared_phone_number, external_id, alias, custom_role_id, moderator, shared, shared_agent, restricted_agent, only_private_comments, ticket_restriction, two_factor_auth_enabled, details, notes, signature, tags (joined with ";"), photo_url, url, created_at, updated_at, last_login_at, user_fields (JSON string), report_csv`.
- **Users compact**: `id, name, email, role, active, verified, suspended, organization_id, organization_name, created_at, last_login_at`.
- **Tickets CSV** (`TicketCSVRow`): `id, subject, status, priority, type, request_id, request_name, request_email, assignee_id, assignee_name, assignee_email, created_at, updated_at, tags, custom_fields, url`. `request_*` means **requester**. Tags joined with ` | `; custom fields as `id=value` joined with ` | ` (objects/arrays JSON-stringified). Unknown/failed user lookups → empty strings.
- **Tickets JSON** (`TicketJSONRecord`): pretty-printed array with `id, subject, status, priority, type, description, requester_id, submitter_id, assignee_id, organization_id, group_id, brand_id, created_at, updated_at, due_at, tags, satisfaction_rating{score,comment}|null, custom_fields[], url`.
- **Failure log** (`TicketFailureLog`, `version: 1`): `uuid, createdAt, updatedAt, filters, format, cursor, ticketIds, executionSummaryId?` at `{failureLogDir}/tickets-failure-{format}-{signature}-{iso-ts}-{uuid}.json`.
- **Summary** (`ExecutionSummary`, `version: 1`, `mode: "tickets"`).

Changing column names/order is a breaking change for users; call it out explicitly.

## 7. HTTP client conventions

Five clients (`ZendeskClient`, `OrganizationClient`, `ZendeskTicketClient`, `ZendeskSearchExportClient`, `UserLookupClient`) each carry a **copy** of the same `fetchWithRetry` (KI-9). Shared semantics:

- Headers: `Authorization: Basic …` from `createAuthHeader`, `Accept`/`Content-Type: application/json`. Global `fetch` (which is what tests mock).
- `maxRetries = 3` attempts. 429 → sleep `Retry-After` seconds (default 60) and `continue` (consumes an attempt). 401/403/404 → throw a message containing `Invalid credentials` / `Insufficient permissions` / `Invalid subdomain`; `isRetryable` matches on those substrings, so **keep those phrases if you edit messages**. Other non-OK or network errors → backoff 1 s, 2 s.
- 100 ms sleep between pages/batches. Show-many batches are 100 IDs (Zendesk's max).
- Bulk-lookup clients (organizations, users) swallow per-batch failures with a warning; the list/incremental/search clients throw.

New Zendesk endpoints: check [`docs/ZENDESK_API.md`](docs/ZENDESK_API.md) for the real response shape and rate limit first, and model the type in `types/zendesk.ts` from the official docs, not from assumptions.

## 8. Testing

- Vitest, `globals: true`, node environment. Tests replace `globalThis.fetch` with `vi.fn()` and restore it in `afterEach`.
- Unit tests cover every module; `tests/integration/export.test.ts` runs the user full/compact flow with mocked HTTP and real file writes (cleans up its CSVs).
- **No live Zendesk calls exist anywhere in the suite.** Fixture response shapes are hand-written. KI-1 shipped because fixtures mirrored the code's assumption instead of the API. When you add or fix a client, build fixtures from the official example responses in `docs/ZENDESK_API.md`, or from a real response. Incremental-ticket fixtures now mirror a live payload.
- Retry tests really sleep (1–3 s each); full run takes ~6 s.
- Missing coverage: `failure-log.ts`, `summary-reporter.ts`, `json-exporter.ts`, `index.ts` have no dedicated test files (exercised partly via orchestrator tests).

Repo rules that apply (from the owner's global instructions): test-first for behavior changes and bug fixes; never delete/skip failing tests; pristine output; new source files start with two `// ABOUTME:` lines (existing files don't yet — KI-12).

## 9. Pitfalls checklist

- Bun runs the code, Vitest runs the tests. `bun test` is the npm script, not Bun's test runner.
- Keep `.ts` extensions in imports.
- Ticket status and end-date filters are **client-side**; Zendesk still streams everything from `start_time`.
- Incremental export is limited to **10 requests/minute** by Zendesk; the 100 ms pacing means large exports will hit 429 and wait (default 60 s). That is expected, not a hang.
- Search Export cursors **expire after 1 hour**; `--from/--to` are passed verbatim into the query and `>`/`<` are strict comparisons (see ZENDESK_API.md §4).
- Failure-log resume is keyed by `format + filters`. Changing any filter or the format starts a fresh namespace.
- `.env`, `*.csv`, `logs/`, `reports/`, `dist/` are gitignored. Never commit credentials or exported customer data (it contains PII: names, emails, phones).
- Zendesk marks API-token auth as **deprecated** in favor of OAuth (ZENDESK_API.md §1). Don't build new auth paths on tokens without discussing it.

## 10. Extension guidance

- New output sink → new exporter in `services/`, return `TicketWriteResult` for tickets, wire in the orchestrator, keep clients unaware of files.
- New report type (e.g. organizations) → `filter[type]=organization` in `ZendeskSearchExportClient`, extend `ReportType`, CLI choices, defaults, and tests.
- New Zendesk resource → new client mirroring the existing ones, or (preferred, but discuss first) extract the shared `fetchWithRetry` into one HTTP helper.
