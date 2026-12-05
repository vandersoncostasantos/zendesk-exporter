# Zendesk Data Exporter

A high-performance TypeScript application built with Bun that exports Zendesk users and tickets with complete data, authentication, pagination handling, and comprehensive error recovery.

## 🚀 Features

- ✅ **Dual Export Types** - Export users or tickets (independently configurable)
- ✅ **User Export Modes** - Full (40+ fields) or compact (11 essential fields)
- ✅ **Ticket Export Formats** - CSV or JSON with advanced filtering
- ✅ **Ticket Filtering** - Filter by status, date range, or export all incrementally
- ✅ **Organization Names** - Compact mode includes organization names for users
- ✅ **Error Recovery** - Failure logs and resumable exports for tickets
- ✅ **Complete Data Export** - Full mode exports all available fields
- ✅ **Authentication** - Secure Zendesk API token authentication
- ✅ **Automatic Pagination** - Handles unlimited records with cursor-based pagination
- ✅ **Rate Limiting** - Intelligent retry logic with exponential backoff
- ✅ **CSV Export** - UTF-8 with BOM for Excel compatibility
- ✅ **Progress Tracking** - Real-time console progress indicators
- ✅ **TypeScript** - Full type safety with strict mode
- ✅ **Comprehensive Tests** - Unit and integration tests with Vitest

## 📋 Prerequisites

- [Bun](https://bun.sh) v1.0.0 or higher
- Zendesk account with API access
- Zendesk API token ([How to generate](https://support.zendesk.com/hc/en-us/articles/4408889192858))

## 🛠️ Installation

```bash
# Clone the repository
git clone https://github.com/vandersoncostasantos/zendesk-exporter.git
cd zendesk-exporter

# Install dependencies
bun install
```

## ⚙️ Configuration

### User Export Configuration

1. Copy the example environment file:

```bash
cp .env.example .env
```

2. Edit `.env` with your Zendesk credentials:

```env
ZENDESK_SUBDOMAIN=your-subdomain
ZENDESK_EMAIL=your-email@example.com
ZENDESK_API_TOKEN=your-api-token
EXPORT_MODE=full
OUTPUT_FILE=users_export.csv
```

### Ticket Export Configuration

For ticket exports, configure additional variables:

```env
ZENDESK_SUBDOMAIN=your-subdomain
ZENDESK_EMAIL=your-email@example.com
ZENDESK_API_TOKEN=your-api-token
EXPORT_MODE=tickets
TICKET_EXPORT_FORMAT=csv
TICKET_OUTPUT_PATH=tickets_export.csv
TICKET_FAILURE_LOG_DIR=logs/ticket-failures
TICKET_SUMMARY_LOG_DIR=logs/ticket-summaries
TICKET_FILTER_START_DATE=2024-01-01
TICKET_FILTER_END_DATE=2024-12-31
TICKET_FILTER_STATUS=open
```

Or for JSON export:

```env
EXPORT_MODE=tickets
TICKET_EXPORT_FORMAT=json
TICKET_JSON_OUTPUT_PATH=tickets_export.json
TICKET_FAILURE_LOG_DIR=logs/ticket-failures
TICKET_SUMMARY_LOG_DIR=logs/ticket-summaries
```

### Getting Your Credentials

- **ZENDESK_SUBDOMAIN**: Your Zendesk subdomain (e.g., if your URL is `https://mycompany.zendesk.com`, use `mycompany`)
- **ZENDESK_EMAIL**: Your Zendesk admin email address
- **ZENDESK_API_TOKEN**: Generate from Admin Center → Apps and integrations → APIs → Zendesk API
- **EXPORT_MODE**: Choose `full`, `compact` (users) or `tickets` (ticket export)

### User Export Modes

#### Full Mode (`EXPORT_MODE=full`)

Exports all 40+ user fields including custom fields, tags, phone numbers, and detailed metadata. Best for comprehensive data analysis and migration purposes.

#### Compact Mode (`EXPORT_MODE=compact`)

Exports only 11 essential fields with organization names included:

- `id` - User ID
- `name` - User's full name
- `email` - Email address
- `role` - User role (end-user, agent, admin)
- `active` - Active status
- `verified` - Email verification status
- `suspended` - Suspension status
- `organization_id` - Organization ID
- `organization_name` - Organization name (fetched from Zendesk Organizations API)
- `created_at` - Account creation timestamp
- `last_login_at` - Last login timestamp

### Ticket Export Options

#### Format Options

- **CSV** (`TICKET_EXPORT_FORMAT=csv`): Standard ticket report with requester and assignee names
- **JSON** (`TICKET_EXPORT_FORMAT=json`): Structured JSON with complete ticket data

#### Filter Options (all optional)

- **TICKET_FILTER_START_DATE**: Start of date range (ISO 8601 format: YYYY-MM-DD)
- **TICKET_FILTER_END_DATE**: End of date range (ISO 8601 format: YYYY-MM-DD)
- **TICKET_FILTER_STATUS**: Filter by status (e.g., `open`, `pending`, `solved`, `closed`)

When no filters are specified, all tickets are exported using incremental cursor-based pagination.

#### Output Locations

- **TICKET_OUTPUT_PATH**: CSV output file path (required for CSV format)
- **TICKET_JSON_OUTPUT_PATH**: JSON output file path (required for JSON format)
- **TICKET_FAILURE_LOG_DIR**: Directory for failure logs (default: `logs/ticket-failures`)
- **TICKET_FAILURE_ARCHIVE_DIR**: Directory for archived failure logs
- **TICKET_SUMMARY_LOG_DIR**: Directory for execution summaries (default: `logs/ticket-summaries`)

## 🚀 Usage

### Run the Exporter

```bash
bun start
```

### CLI Reports

Use the `report` command when you need an exact report filtered by creation date or update date. The CLI reads Zendesk credentials from `.env`, while command-line flags define the report itself.

Minimal `.env` required for CLI reports:

```env
ZENDESK_SUBDOMAIN=your-subdomain
ZENDESK_EMAIL=your-email@example.com
ZENDESK_API_TOKEN=your-api-token
```

Command syntax:

```bash
bun run cli -- report --type <users|tickets> --from <date> --to <date> --date-field <created|updated> [--format <csv|json>] [--output <path>]
```

Options:

- `--type`: report resource type. Use `users` or `tickets`.
- `--from`: start of the date range. Accepts ISO dates such as `2024-01-01` or timestamps such as `2024-01-01T00:00:00Z`.
- `--to`: end of the date range. Accepts the same formats as `--from`.
- `--date-field`: field used for filtering. Use `created` for `created_at` or `updated` for `updated_at`.
- `--format`: output format. Defaults to `csv`. Use `json` only for ticket reports, because JSON output is currently supported for tickets.
- `--output`: output file path. If omitted, the CLI uses `users_report.csv`, `tickets_report.csv`, or `tickets_report.json`.

Generate a users CSV report by creation date:

```bash
bun run cli -- report \
  --type users \
  --from 2024-01-01 \
  --to 2024-01-31 \
  --date-field created \
  --format csv \
  --output reports/users-created-jan-2024.csv
```

Generate a users CSV report by update date:

```bash
bun run cli -- report \
  --type users \
  --from 2024-01-01T00:00:00Z \
  --to 2024-01-31T23:59:59Z \
  --date-field updated \
  --output reports/users-updated-jan-2024.csv
```

Generate a tickets CSV report:

```bash
bun run cli -- report \
  --type tickets \
  --from 2024-01-01 \
  --to 2024-01-31 \
  --date-field created \
  --output reports/tickets-created-jan-2024.csv
```

Generate a tickets JSON report:

```bash
bun run cli -- report \
  --type tickets \
  --from 2024-01-01 \
  --to 2024-01-31 \
  --date-field updated \
  --format json \
  --output reports/tickets-updated-jan-2024.json
```

Display CLI help:

```bash
bun run cli -- report --help
```

The `report` command uses Zendesk Search Export internally, so it is the recommended path for exact `created_at` or `updated_at` report windows. The legacy `EXPORT_MODE=tickets` flow remains available for incremental, resumable ticket exports with failure logs.

#### Standalone Binaries

Build standalone executables for users who do not have Bun installed:

```bash
bun run build:linux
bun run build:windows
bun run build:darwin:arm64
bun run build:darwin:x64
```

After building, run the binary with the same `report` arguments:

```bash
./dist/zendesk-exporter-linux-x64 report --type users --from 2024-01-01 --to 2024-01-31 --date-field created --output reports/users.csv
```

On Windows:

```powershell
.\dist\zendesk-exporter-windows-x64.exe report --type tickets --from 2024-01-01 --to 2024-01-31 --date-field updated --format json --output reports\tickets.json
```

### User Export Examples

**Full Mode:**

```
[INFO] Zendesk Exporter
[INFO] ==================================================
[INFO] Subdomain: mycompany
[INFO] Export mode: full
[INFO] ==================================================
[INFO] Fetching users from Zendesk...
├─ Page 1: 100 users fetched (Total: 100)
├─ Page 2: 100 users fetched (Total: 200)
├─ Page 3: 75 users fetched (Total: 275)
[INFO] ==================================================
[INFO] Exporting 275 users to CSV (full mode)...
✅ Successfully exported 275 users to users_export.csv
[INFO] ==================================================
✅ Export completed successfully in 2.3s
```

**Compact Mode:**

```
[INFO] Zendesk Exporter
[INFO] ==================================================
[INFO] Subdomain: mycompany
[INFO] Export mode: compact
[INFO] ==================================================
[INFO] Fetching users from Zendesk...
├─ Page 1: 100 users fetched (Total: 100)
[INFO] ==================================================
[INFO] Fetching 45 organization(s)...
├─ Batch 1/1: 45 organization(s) fetched (Total: 45)
[INFO] Successfully fetched 45 organization(s)
[INFO] ==================================================
[INFO] Exporting 275 users to CSV (compact mode)...
✅ Successfully exported 275 users to users_export.csv
[INFO] ==================================================
✅ Export completed successfully in 2.8s
```

### Ticket Export Examples

**CSV Export with Filters:**

```
[INFO] Zendesk Exporter
[INFO] ==================================================
[INFO] Subdomain: mycompany
[INFO] Export mode: tickets
[INFO] Format: csv
[INFO] Filters: {"status":"open","startDate":"2024-01-01"}
[INFO] Failure log directory: logs/ticket-failures
[INFO] Summary directory: logs/ticket-summaries
[INFO] ==================================================
[INFO] Fetching tickets from Zendesk (incremental export)...
├─ Page 1: 500 tickets fetched (Total: 500)
├─ Page 2: 500 tickets fetched (Total: 1000)
[INFO] ==================================================
[INFO] Exporting 1000 tickets to CSV (ticket mode)...
✅ Successfully exported 1000 tickets to tickets_export.csv
[INFO] ==================================================
Summary:
├─ Total: 1000
├─ Successful: 1000
├─ Failed: 0
├─ End of stream: true
├─ Output: tickets_export.csv
└─ Summary: logs/ticket-summaries/tickets-summary-csv-...json

✅ Export completed successfully in 15.2s
```

**JSON Export with Resume:**

If a previous export failed partially, the exporter detects the failure log and resumes:

```
[INFO] Previous failure log found. Resuming from cursor: abc123...
[INFO] Fetching tickets from Zendesk...
├─ Page 1: 300 tickets fetched (Total: 300)
[INFO] ==================================================
[INFO] Exporting 300 tickets to JSON (ticket mode)...
✅ Successfully exported 300 tickets to tickets_export.json
[INFO] ==================================================
Summary:
├─ Total: 300
├─ Successful: 300
├─ Failed: 0
├─ End of stream: true
├─ Output: tickets_export.json
├─ Archived failure log: logs/ticket-failures/archived/...json
└─ Summary: logs/ticket-summaries/tickets-summary-json-...json
```

## 📊 Exported Data

### User Fields

The CSV includes all available user fields:

#### Identity & Contact

- `id`, `name`, `email`, `phone`, `url`
- `external_id`, `alias`

#### Role & Access

- `role`, `active`, `verified`, `suspended`
- `custom_role_id`, `moderator`, `restricted_agent`

#### Organization

- `organization_id`, `default_group_id`

#### Settings

- `locale`, `locale_id`, `time_zone`
- `chat_only`, `shared`, `shared_agent`
- `two_factor_auth_enabled`

#### Profile

- `details`, `notes`, `signature`
- `photo_url`, `tags`

#### Tickets

- `ticket_restriction`, `only_private_comments`

#### Timestamps

- `created_at`, `updated_at`, `last_login_at`

#### Custom Data

- `user_fields` (JSON stringified)

### Ticket Fields (CSV Format)

- `id`, `subject`, `status`, `priority`, `type`
- `request_id`, `request_name`, `request_email`
- `assignee_id`, `assignee_name`, `assignee_email`
- `created_at`, `updated_at`
- `tags` (` | ` separated)
- `custom_fields` (`id=value` pairs separated by ` | `)
- `url`

`request_id` is the ticket `requester_id` exported with the report-friendly column name. `request_name`, `request_email`, `assignee_name`, and `assignee_email` are resolved from Zendesk user IDs before writing the CSV; if a user cannot be resolved, the corresponding name and email columns are left empty.

### Ticket Fields (JSON Format)

All ticket fields are included with their full structure, including nested objects for satisfaction ratings and custom fields.

## 📋 Failure Logs and Resumable Exports

When exporting tickets, the application creates:

1. **Failure Log**: Records failed tickets and the cursor position to resume from
2. **Execution Summary**: Records metadata about the export (start/end time, counts, output paths)

This enables:

- **Resumable Exports**: If export fails mid-way, restart to continue from last cursor
- **Audit Trail**: Summary files track all exports and their results
- **Error Analysis**: Failed ticket IDs are recorded for investigation

Failure logs are automatically archived when export completes successfully.

## 🧪 Testing

The project includes comprehensive tests using Vitest:

```bash
# Run all tests
bun test

# Run tests with UI
bun test:ui

# Run tests with coverage
bun test:coverage

# Run tests once (CI mode)
bun run test:run

# Type checking
bun run type-check
```

### Test Coverage

- ✅ **Unit Tests**: Authentication, Zendesk Client, CSV Exporter, Ticket Client, Configuration
- ✅ **Integration Tests**: End-to-end user and ticket export processes
- ✅ **Mocked API Responses**: No real API calls during testing

## 🏗️ Project Structure

```
zendesk-exporter/
├── src/
│   ├── index.ts                      # Application entry point
│   ├── config/
│   │   └── env.ts                   # Environment configuration
│   ├── services/
│   │   ├── zendesk-client.ts        # User API client
│   │   ├── ticket-client.ts         # Ticket API client
│   │   ├── organization-client.ts   # Organization API client
│   │   ├── csv-exporter.ts          # CSV generation service
│   │   ├── json-exporter.ts         # JSON generation service
│   │   ├── failure-log.ts           # Failure log management
│   │   └── summary-reporter.ts      # Execution summary creation
│   ├── types/
│   │   └── zendesk.ts               # TypeScript interfaces
│   └── utils/
│       ├── auth.ts                  # Authentication utilities
│       └── logger.ts                # Logging utility
├── tests/
│   ├── unit/                        # Unit tests
│   └── integration/                 # Integration tests
├── logs/                            # Log directories (created at runtime)
├── .env.example                     # Environment template
├── package.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## 🔐 Security Best Practices

- ✅ API credentials stored in `.env` (not committed to git)
- ✅ Environment validation on startup
- ✅ HTTPS-only connections
- ✅ No logging of sensitive data
- ✅ Base64 encoded authentication headers

## 🎯 API Details

### Authentication

Uses Zendesk API Token authentication with Basic Auth:

```
Authorization: Basic base64(email/token:api_token)
```

### Endpoints

**Users:**

```
GET https://{subdomain}.zendesk.com/api/v2/users.json
```

**Tickets (Incremental):**

```
GET https://{subdomain}.zendesk.com/api/v2/incremental/tickets/cursor.json
```

**Organizations:**

```
GET https://{subdomain}.zendesk.com/api/v2/organizations/show_many.json
```

### Pagination

- Uses cursor-based pagination for optimal performance
- Maximum 100 records per page
- Automatically follows `links.next` until all records are fetched

### Rate Limits

- **Professional/Enterprise**: 700 requests/minute
- **Team**: 400 requests/minute
- Automatic retry with exponential backoff on rate limit (429)

## 🐛 Error Handling

The application handles various error scenarios:

| Error Code | Description              | Action                         |
| ---------- | ------------------------ | ------------------------------ |
| 401        | Invalid credentials      | Exit with error message        |
| 403        | Insufficient permissions | Exit with error message        |
| 404        | Invalid subdomain        | Exit with error message        |
| 429        | Rate limit exceeded      | Wait and retry automatically   |
| 5xx        | Server error             | Retry up to 3 times            |
| Network    | Connection issues        | Retry with exponential backoff |

## 📈 Performance

- **Memory Efficient**: Streaming CSV/JSON writes for large datasets
- **Fast**: Cursor-based pagination (better than offset-based)
- **Reliable**: Automatic retries with exponential backoff
- **Scalable**: Handles unlimited records

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📝 License

This project is licensed under the MIT License — see [LICENSE](LICENSE).

## 🆘 Troubleshooting

### Invalid Credentials Error

```
❌ Export failed: Invalid credentials. Please check your email and API token.
```

**Solution**: Verify your `ZENDESK_EMAIL` and `ZENDESK_API_TOKEN` in `.env`

### Invalid Subdomain Error

```
❌ Export failed: Invalid subdomain or endpoint not found.
```

**Solution**: Check your `ZENDESK_SUBDOMAIN` in `.env` (use only the subdomain, not the full URL)

### Rate Limit Warning

```
⚠️  Rate limit hit. Waiting 60 seconds...
```

**Solution**: This is normal and handled automatically. The app will wait and retry.

### Missing Environment Variables

```
❌ Export failed: ZENDESK_SUBDOMAIN is required in .env file
```

**Solution**: Create a `.env` file based on `.env.example` and fill in all required values

## 📚 Additional Resources

- [End-User Guide (Portuguese / pt-BR)](docs/guia-do-usuario.md) ([PDF version](docs/guia-do-usuario.pdf))
- [Zendesk API Documentation](https://developer.zendesk.com/api-reference/)
- [Zendesk Users API](https://developer.zendesk.com/api-reference/ticketing/users/users/)
- [Zendesk Tickets API](https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/)
- [Bun Documentation](https://bun.sh/docs)
- [Vitest Documentation](https://vitest.dev/)

## 🎉 Acknowledgments

Built with:

- [Bun](https://bun.sh) - Fast JavaScript runtime
- [TypeScript](https://www.typescriptlang.org/) - Type safety
- [Vitest](https://vitest.dev/) - Testing framework
- [fast-csv](https://www.npmjs.com/package/fast-csv) - CSV generation
- [dotenv](https://www.npmjs.com/package/dotenv) - Environment management
