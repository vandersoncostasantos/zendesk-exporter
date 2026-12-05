# Known issues and gaps

Found while documenting the repository on 2026-12-01 by reading the code and comparing it with the Zendesk API reference ([ZENDESK_API.md](ZENDESK_API.md)). **None of these has been fixed yet.** Fix each one test-first, as a separate change, and discuss behavior changes (output contracts, resume semantics) with the owner before you start.

Severity: **High** means the export result can be silently wrong. **Medium** means data loss or confusing behavior in edge cases. **Low** covers maintainability or hygiene.

| ID | Severity | Area | Status |
| -- | -------- | ---- | ------ |
| KI-1 | High | Incremental ticket pagination | **Fixed** (2026-12-01) |
| KI-2 | Medium | Failure log not written on stream errors | Confirmed in code (partly narrowed by the KI-1 fix) |
| KI-3 | Medium | Resume overwrites previous output | Confirmed in code |
| KI-4 | Medium | Failed ticket IDs never retried | Confirmed in code |
| KI-5 | Medium | Report date bounds are exclusive / ambiguous | Hypothesis (syntax unverified) |
| KI-6 | Low | Deleted tickets and duplicates in incremental stream | Confirmed against docs |
| KI-7 | Low | 429 consumes retry attempts; generic error after 3×429 | Confirmed in code |
| KI-8 | Low | Everything held in memory | Confirmed in code |
| KI-9 | Low | `fetchWithRetry` duplicated in 5 clients | Confirmed in code |
| KI-10 | Low | Silent blanks when lookup batches fail | Confirmed in code |
| KI-11 | Low | `@fast-csv/format` not a declared dependency | Confirmed in code |
| KI-12 | Low | Source files lack `ABOUTME:` headers | Confirmed in code |
| KI-13 | Low | API-token auth deprecated by Zendesk | Confirmed against docs |

---

### KI-1 — Incremental cursor response parsed with the wrong shape (High, fixed)

- **Where:** `src/services/ticket-client.ts` (`fetchIncrementalTickets`), `ZendeskTicketsResponse` in `src/types/zendesk.ts`, and fixtures in `tests/unit/zendesk-ticket-client.test.ts` / `report-orchestrator.test.ts`.
- **Docs:** the cursor endpoint returns top-level `after_url`, `after_cursor`, `before_url`, `before_cursor`, `end_of_stream`. It returns no `meta`, `links`, or `end_time`.
- **Code:** it reads `data.links?.next`, `data.meta?.after_cursor`, and `data.end_time`.
- **Expected effect on a real account:** only the first page is fetched (up to 1000 tickets), and the run reports `endOfStream: true`. `lastCursor` stays `null` (or the resume cursor), and the `TICKET_FILTER_END_DATE` early stop never triggers. An account with more than 1000 changed tickets in the window gets a truncated export that looks complete.
- **Live confirmation (2026-12-01, read-only `curl` against a production account):** with `per_page=2` the response's top-level keys were exactly `after_cursor, after_url, before_cursor, before_url, end_of_stream, tickets`. It had no `meta`, `links` or `end_time`. `end_of_stream` was `false`, and following `after_url` returned the next page. With the default page size, the 30-day window returned 196 tickets and `end_of_stream: true` in a single page. So the default window is not truncated **for that account today**, but any window with more than 1000 changed tickets is. In every run `lastCursor` stays `null`, so a failure log never stores a usable cursor.
- **Why the tests pass:** the fixtures mirror the code's assumption, not the API.
- **Fix (2026-12-01, test-first):** `ZendeskIncrementalTicketsResponse` now models the real payload. The client follows `after_url`, keeps the last non-null `after_cursor` as `lastCursor`, and stops on `end_of_stream`. `endOfStream` is `false` if a page lacks `after_url` before the stream ends. The end-date early stop now uses the last ticket's `generated_timestamp` (the stream's sort key) instead of the non-existent `end_time`. `ZendeskTicketsResponse` now only describes `show_many`. Fixtures in `zendesk-ticket-client.test.ts` and `report-orchestrator.test.ts` mirror the real response.
- **Live verification after the fix:** an `EXPORT_MODE=tickets` JSON run from 2026-01-01 fetched 3 pages (1000 + 1000 + 40). It exported 2040 tickets with 2040 unique IDs, wrote no failure log, and ended with `end_of_stream: true`. Before the fix it would have stopped at 1000.

### KI-2 — The `!endOfStream` failure-log branch is unreachable (Medium)

- Since the KI-1 fix, `endOfStream` is `false` only when Zendesk returns a page without `after_url` before `end_of_stream`. That is an anomalous case. In practice `failedCount > 0 || !endOfStream` almost always reduces to `failedCount > 0`.
- If a page fails after retries, the exception propagates to `main`: tickets already fetched are discarded, and no failure log, cursor, or summary is written. "Resume" therefore only covers serialization failures, not network or API failures.

### KI-3 — A resumed run overwrites the previous output file (Medium)

- On resume, only tickets after the saved cursor are fetched, and the exporters `writeFileSync` the configured output path. The earlier file is replaced, not appended or merged. Users who rely on resume end up with only the delta.

### KI-4 — `ticketIds` in the failure log are never retried (Medium)

- The failure log stores `failedTicketIds`, but the next run only uses `cursor`, and that cursor points *after* those tickets. `ZendeskTicketClient.fetchTicketsByIds` exists for this purpose but nothing in production calls it.

### KI-5 — Report date range semantics (Medium, hypothesis)

- The query is `field>from field<to`, with values passed verbatim. Strict `>`/`<` probably excludes both boundary days when you pass date-only values. The time zone used for date-only values is unverified (see ZENDESK_API.md §4). The Portuguese user guide works around this by recommending full datetimes. The CLI help and README do not mention it.
- Also: the search index lags by a few minutes, and search-export cursors expire after 1 hour.

### KI-6 — Incremental stream includes deleted tickets and repeats (Low)

- `exclude_deleted` is not sent, so deleted tickets are exported. The same ticket can appear more than once when it is updated during the window, and nothing dedupes by `id`.

### KI-7 — Retry budget and 429 handling (Low)

- In every `fetchWithRetry`, a 429 sleeps and then `continue`s, which uses up one of the 3 attempts. Three consecutive 429s end with the generic `Failed to fetch … after retries`, because `lastError` is still `null`. That generic error hides the rate limit.
- All other 4xx statuses (400, 422, …) are retried as if they were transient.
- The pacing (100 ms) ignores the 10 req/min incremental limit, so 429 is the normal throttle.

### KI-8 — Memory footprint (Low)

- All users, tickets, and CSV rows are accumulated in arrays and written once at the end. This is fine for typical accounts. Very large accounts (millions of tickets) would need streaming writes.

### KI-9 — Duplicated HTTP logic (Low)

- `fetchWithRetry`, `isRetryable(Error)`, and `sleep` are copied in `zendesk-client.ts`, `organization-client.ts`, `ticket-client.ts`, `search-export-client.ts`, and `user-lookup-client.ts`. Error messages differ slightly per client. Retry classification depends on substrings of those messages. Extracting a shared helper is a refactor that needs approval first.
- `failure-log.ts` and `summary-reporter.ts` also duplicate the filter-signature logic.

### KI-10 — Lookup failures produce silent blanks (Low)

- `OrganizationClient` and `UserLookupClient` log a warning and continue when a batch fails. The CSV then has empty `organization_name` / `request_name` / `assignee_name` cells, and the run still exits 0.

### KI-11 — Undeclared direct dependency (Low)

- `csv-exporter.ts` imports `@fast-csv/format`, but `package.json` declares `fast-csv`. This works only because Bun hoists the transitive package. Declare `@fast-csv/format` directly, or import from `fast-csv`.

### KI-12 — Missing `ABOUTME:` headers (Low)

- The owner's convention is that every source file starts with two `// ABOUTME:` lines. No file in `src/` or `tests/` has them yet. Add them to any file you create, and add them to existing files when you touch them.

### KI-13 — API-token auth is deprecated upstream (Low, strategic)

- Zendesk's security page labels API tokens "deprecated" and asks existing customers to migrate to OAuth. No date was given. Supporting OAuth would be an architecture change; see ZENDESK_API.md §1.

## Minor observations (not bugs)

- Tags are joined with `;` in the users CSV and with ` | ` in the tickets CSV.
- The tickets CSV names requester columns `request_id/request_name/request_email`.
- `TicketJSONRecord` drops some fields (`via`, `custom_status_id`, `ticket_form_id`, `collaborator_ids`, …) even though `ZendeskTicket` types them.
- `.agents/plans/ticket-export-plan.md` describes an earlier design based on `/tickets.json?page[size]=100`, which was not implemented. It is history, not a spec.
