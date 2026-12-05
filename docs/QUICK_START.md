# Quick start — Zendesk Exporter

## Prerequisites

- [Bun](https://bun.sh) installed
- Zendesk subdomain, agent email, and API token

## Install

```bash
bun install
cp .env.example .env
# Edit .env with your credentials and export mode
```

## Required environment variables

| Variable | Description |
| -------- | ----------- |
| `ZENDESK_SUBDOMAIN` | Subdomain only (e.g. `mycompany` from `mycompany.zendesk.com`) |
| `ZENDESK_EMAIL` | Zendesk account email |
| `ZENDESK_API_TOKEN` | API token from Admin Center |

## User export (default)

Set user mode with `EXPORT_MODE` (optional; defaults to `full`).

```env
EXPORT_MODE=full
OUTPUT_FILE=users_export.csv
```

- **`full`** — All supported user columns in CSV (UTF-8 BOM).
- **`compact`** — Eleven essential columns; fetches organization names when users belong to an organization.

```bash
bun start
```

## Ticket export

```env
EXPORT_MODE=tickets
TICKET_EXPORT_FORMAT=csv
TICKET_OUTPUT_PATH=tickets_export.csv

# Optional: JSON instead of CSV
# TICKET_EXPORT_FORMAT=json
# TICKET_JSON_OUTPUT_PATH=tickets_export.json

# Optional directories (defaults shown)
TICKET_FAILURE_LOG_DIR=logs/ticket-failures
TICKET_FAILURE_ARCHIVE_DIR=logs/ticket-failures/archived
TICKET_SUMMARY_LOG_DIR=logs/ticket-summaries

# Optional filters (ISO 8601 dates where applicable)
# TICKET_FILTER_START_DATE=2025-01-01T00:00:00Z
# TICKET_FILTER_END_DATE=2025-12-31T23:59:59Z
# TICKET_FILTER_STATUS=open
```

```bash
bun start
```

After a ticket run, check the configured output file plus `logs/ticket-summaries` for a JSON summary. If the run stopped early or some tickets failed serialization, a failure log may appear under `TICKET_FAILURE_LOG_DIR`; a later run can resume using that log (see [AGENTS.md](../AGENTS.md)).

Ticket CSV output uses these columns by default: `id`, `subject`, `status`, `priority`, `type`, `request_id`, `request_name`, `request_email`, `assignee_id`, `assignee_name`, `assignee_email`, `created_at`, `updated_at`, `tags`, `custom_fields`, and `url`. Tags are separated by ` | `. Custom fields are exported as `id=value` pairs separated by ` | `.

## CLI reports

Use the `report` command when you need an exact date-filtered report by creation or update date. The command reads Zendesk credentials from `.env`, and CLI flags take precedence over output defaults.

```bash
bun run cli -- report --type users --from 2024-01-01 --to 2024-01-31 --date-field created --format csv --output reports/users.csv
bun run cli -- report --type tickets --from 2024-01-01 --to 2024-01-31 --date-field updated --format json --output reports/tickets.json
```

Options:

- `--type`: `users` or `tickets`
- `--from` / `--to`: ISO 8601 date or timestamp
- `--date-field`: `created` or `updated`
- `--format`: `csv` by default; `json` is supported for ticket reports
- `--output`: optional output path; defaults to `users_report.csv`, `tickets_report.csv`, or `tickets_report.json`

For standalone executables, build per operating system:

```bash
bun run build:linux
bun run build:windows
bun run build:darwin:arm64
bun run build:darwin:x64
```

## Get an API token

1. Zendesk Admin Center → **Apps and integrations** → **APIs** → **Zendesk API**
2. **Add API token**, copy into `.env`

## Common issues

- **Invalid credentials** — Check `ZENDESK_EMAIL` and `ZENDESK_API_TOKEN`.
- **Invalid subdomain** — Use the short subdomain string, not the full URL.
- **Rate limits** — Handled automatically; the CLI waits and retries.

## Development

```bash
bun dev
bun test
bun run test:run
bun run type-check
```

## Next steps

- [AGENTS.md](../AGENTS.md) — Full architecture for coding agents
- [docs/ARCHITECTURE.md](ARCHITECTURE.md) — Diagrams and data flow
- [docs/PROJECT_SUMMARY.md](PROJECT_SUMMARY.md) — Structure and test inventory
- [README.md](../README.md) — Detailed product documentation
