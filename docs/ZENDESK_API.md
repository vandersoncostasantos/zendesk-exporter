# Zendesk API — what this repo uses and what the docs say

Distilled from the official reference at <https://developer.zendesk.com/api-reference/> (read on 2026-12-01) and compared with the code. Each section says what Zendesk documents, what the code does, and where they differ. Statements marked **unverified** could not be confirmed from the official pages; confirm them against a real account (sandbox preferred) before relying on them.

Base URL everywhere: `https://{ZENDESK_SUBDOMAIN}.zendesk.com/api/v2`.

## Endpoint inventory

| Endpoint | Code | Pagination | Page/batch size | Rate limit (docs) |
| -------- | ---- | ---------- | --------------- | ----------------- |
| `GET /users.json?page[size]=100` | `ZendeskClient.fetchAllUsers` | cursor (`meta` + `links`) | max 100 | plan limit (see §2) |
| `GET /organizations/show_many.json?ids=…` | `OrganizationClient` | none (batched) | max 100 ids | plan limit |
| `GET /users/show_many.json?ids=…` | `UserLookupClient` | none (batched) | max 100 ids | plan limit |
| `GET /tickets/show_many.json?ids=…` | `ZendeskTicketClient.fetchTicketsByIds` (not used in production) | none (batched) | 100 ids (**unverified**, reported by a page summary) | plan limit |
| `GET /incremental/tickets/cursor.json` | `ZendeskTicketClient.fetchIncrementalTickets` | incremental cursor (**different shape**, §3) | default and max 1000 | **10 req/min** (30 with High Volume add-on) |
| `GET /search/export` | `ZendeskSearchExportClient` | cursor (`meta` + `links`) | max 1000, docs recommend 100 | **100 req/min** per account |

The docs list the incremental cursor endpoint as `/api/v2/incremental/tickets/cursor` (no `.json`). The code uses `.json`. Zendesk generally accepts both forms, but this is **unverified** for this endpoint.

## 1. Authentication

Source: <https://developer.zendesk.com/api-reference/introduction/security-and-auth/>

- **API token**: `Authorization: Basic base64("{email}/token:{api_token}")`. This is what `src/utils/auth.ts` builds.
- The docs heading reads **"API token (deprecated)"** and states existing customers using basic auth or API tokens "will have to migrate to OAuth access tokens". No cut-off date was given on the page.
- **OAuth**: `Authorization: Bearer {access_token}`. A token is scoped to one Zendesk instance.
- Up to 256 API tokens per account (2048 for accounts already above 256).

Implication: token auth works today but is on a deprecation path. An OAuth option would change `createAuthHeader`, config, and docs. That is an architecture decision, so discuss it first.

## 2. Rate limits

Source: <https://developer.zendesk.com/api-reference/introduction/rate-limits/>

- Support API requests/minute by plan: Team 200, Growth/Professional 400, Enterprise 700, Enterprise Plus or High Volume add-on 2500. Legacy Essential: 10.
- Endpoint-specific: **Incremental exports 10/min** (30 with High Volume). **Search export 100/min**, which also counts toward the global limit.
- When the limit is exceeded the API returns **HTTP 429** with a `Retry-After` header in seconds. The code honors it, defaulting to 60 s when the header is missing.
- Informational headers: `X-Rate-Limit`, `X-Rate-Limit-Remaining`, `ratelimit-limit`, `ratelimit-remaining`, `ratelimit-reset`, `zendesk-ratelimit-tickets-index`. The code reads none of them.

Implication: with 100 ms between pages, an incremental export with more than 10 pages will get a 429 and sleep. A 429 also consumes one of the 3 attempts in `fetchWithRetry` (see KNOWN_ISSUES KI-7).

## 3. Incremental ticket export (cursor-based)

Source: <https://developer.zendesk.com/api-reference/ticketing/ticket-management/incremental_exports/>

**Documented request**
- First call: `?start_time=<unix epoch seconds>`. It "must be at least one minute in the past", and the latest minute is never returned. The code clamps to `now - 60`.
- Next calls: `?cursor=<after_cursor>`, or simply follow `after_url`.
- Optional: `per_page` (default and max 1000), `exclude_deleted=true` (deleted tickets are **included by default**), `include=` sideloads such as `users`, `groups`, `organizations`, `metric_sets`, and `support_type_scope` (`agent` default, `all`, `ai_agent`).

**Documented response (top level, no `meta`/`links`)**

```json
{
  "tickets": [ ... ],
  "after_url": "https://acme.zendesk.com/api/v2/incremental/tickets/cursor.json?cursor=MTU3NjYxMzUzOS4wfHw0NTF8",
  "after_cursor": "MTU3NjYxMzUzOS4wfHw0NTF8",
  "before_url": null,
  "before_cursor": null,
  "end_of_stream": true
}
```

- `end_of_stream: true` means you are caught up. Keep `after_cursor` and use it for the next sync.
- There is **no `end_time`** in the cursor variant. `end_time`, `next_page` and `count` belong to the time-based `/incremental/tickets.json` variant.

**What the code reads** (`ticket-client.ts`, type `ZendeskIncrementalTicketsResponse`):
- It follows `after_url` and keeps the last non-null `after_cursor` as the resume cursor.
- It stops on `end_of_stream`.
- For `TICKET_FILTER_END_DATE` it stops early once the last ticket's `generated_timestamp` passes the end date. The stream is sorted by that field, and the cursor variant has no `end_time`.

A live response on 2026-12-01 had exactly the six top-level keys shown above. Before that date the code read `meta`/`links`/`end_time` and stopped after the first page (KI-1, now fixed).

**Other semantics worth knowing**
- The stream holds tickets *changed* since `start_time`, ordered by update time (general Zendesk behavior, not re-checked on 2026-12-01). A ticket can appear more than once across pages, or across runs, when it is updated again. Consumers that need unique tickets must dedupe by `id`, keeping the latest `updated_at`. The code does not dedupe.
- Deleted tickets appear in the stream unless `exclude_deleted=true` is sent. Their `status` representation is **unverified**: the ticket docs list no "deleted" status.
- Archived tickets: not addressed on the page (**unverified**).

## 4. Search export

Source: <https://developer.zendesk.com/api-reference/ticketing/ticket-management/search/>

- `GET /search/export?query=…&filter[type]=ticket|user|organization|group&page[size]=N`. Both `query` and `filter[type]` are required, and putting `type:` inside the query string is an error.
- Response: `results[]`, `meta.has_more`, `meta.after_cursor`, `links.next`, `links.prev` (always null). There is **no count**; use `GET /search/count` if you need one.
- The `after_cursor` **expires after one hour**.
- Results are ordered by `created_at` only.
- Indexing lag: new or updated records can take "up to a few minutes" to become searchable, so a report ending at "now" can miss the most recent changes.
- Max 1000 per page. The docs recommend 100 to avoid timeouts on accounts with many archived tickets. The code uses 100.
- The regular `/search` endpoint, which this repo does not use, caps at 1000 results total. That cap is why the repo uses `/search/export`.

**Query the code builds**: `{dateField}>{from} {dateField}<{to}`, e.g. `created>2024-01-01 created<2024-01-31`. The CLI validates `--from/--to` only with `Date.parse`, then passes them **verbatim**.

- `>` and `<` are strict comparisons in Zendesk search syntax. With date-only values this likely excludes both boundary days. The exact inclusivity and the time zone used for date-only values are **unverified**: the developer guide page returned 404, and the authoritative "Zendesk Support search reference" lives on support.zendesk.com. The Portuguese user guide already tells users to pass full datetimes (`2026-05-12T23:59:59Z`) to sidestep this.
- Whether `>=`/`<=` are supported is **unverified**.

## 5. Users and organizations

Sources: <https://developer.zendesk.com/api-reference/ticketing/users/users/>, <https://developer.zendesk.com/api-reference/ticketing/organizations/organizations/>, <https://developer.zendesk.com/api-reference/introduction/pagination/>

- `GET /users` returns at most 100 per page. Cursor pagination is recommended: repeat until `meta.has_more` is false, following `links.next`. Offset pagination stops at 100 pages / 10,000 records (HTTP 400 beyond that). That limit is why the code uses `page[size]`.
- `show_many` endpoints for users and organizations accept up to **100** ids or external ids per call.
- The users endpoint has its own incremental export (`/incremental/users/cursor.json`, 20 req/min, 60 with High Volume). This repo does not use it. It would be the right tool for an incremental user sync.

## 6. Ticket field values

Source: <https://developer.zendesk.com/api-reference/ticketing/tickets/tickets/>

- `status`: `new`, `open`, `pending`, `hold`, `solved`, `closed`. With custom statuses enabled this is the status *category*, and the specific status lives in `custom_status_id`, which can be sideloaded as `custom_statuses`.
- `type`: `problem`, `incident`, `question`, `task` (or null).
- `priority`: `urgent`, `high`, `normal`, `low` (or null).

`TICKET_FILTER_STATUS` compares against `status` only, so it filters by category, not by custom status.

## 7. Pagination cheat-sheet

| Style | Request | Continue while | Next page |
| ----- | ------- | -------------- | --------- |
| Standard cursor (`users`, `search/export`) | `page[size]=N` | `meta.has_more === true` | `links.next` (or `page[after]=meta.after_cursor`) |
| Incremental cursor (`incremental/*/cursor`) | `start_time` then `cursor` | `end_of_stream === false` | `after_url` (or `cursor=after_cursor`) |
| Incremental time-based (`incremental/tickets.json`) | `start_time` | `end_of_stream === false` | `next_page` (or `start_time=end_time`) |
| Offset (legacy) | `page`, `per_page` | `next_page !== null` | `next_page`; capped at 100 pages / 10k records |
