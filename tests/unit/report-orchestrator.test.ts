import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "fs";
import { join } from "path";
import { tmpdir } from "os";
import {
  runReportExport,
  runTicketExport,
} from "../../src/services/report-orchestrator.ts";
import { Logger } from "../../src/utils/logger.ts";
import type {
  ReportExportConfig,
  TicketExportConfig,
  ZendeskTicket,
  ZendeskUser,
} from "../../src/types/zendesk.ts";

describe("report orchestrator", () => {
  const originalFetch = global.fetch;
  let tempDir: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
    tempDir = mkdtempSync(join(tmpdir(), "zendesk-exporter-"));
  });

  afterEach(() => {
    global.fetch = originalFetch;
    rmSync(tempDir, { recursive: true, force: true });
  });

  const createResponse = (results: unknown[]) =>
    ({
      ok: true,
      status: 200,
      json: async () => ({
        results,
        links: { next: null, prev: null },
        meta: { has_more: false, after_cursor: null },
      }),
      headers: new Headers(),
    } as unknown as Response);

  const createConfig = (
    report: ReportExportConfig["report"]
  ): ReportExportConfig => ({
    subdomain: "example",
    email: "agent@example.com",
    apiToken: "token",
    exportMode: "report",
    report,
  });

  const createTicketConfig = (outputPath: string): TicketExportConfig => ({
    subdomain: "example",
    email: "agent@example.com",
    apiToken: "token",
    exportMode: "tickets",
    ticket: {
      format: "csv",
      csvOutputPath: outputPath,
      failureLogDir: join(tempDir, "failures"),
      failureArchiveDir: join(tempDir, "failures", "archived"),
      summaryDir: join(tempDir, "summaries"),
      filters: { startDate: "2024-01-01" },
    },
  });

  it("writes ticket reports as JSON when requested", async () => {
    const outputPath = join(tempDir, "tickets.json");
    (fetch as unknown as Mock).mockResolvedValue(
      createResponse([createTicket(123)])
    );

    await runReportExport(
      createConfig({
        type: "tickets",
        format: "json",
        outputPath,
        filters: {
          startDate: "2024-01-01",
          endDate: "2024-01-31",
          dateField: "updated",
        },
      }),
      new Logger()
    );

    const records = JSON.parse(readFileSync(outputPath, "utf-8"));
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ id: 123, subject: "Ticket 123" });
  });

  it("writes user reports as CSV", async () => {
    const outputPath = join(tempDir, "users.csv");
    (fetch as unknown as Mock).mockResolvedValue(
      createResponse([createUser(456)])
    );

    await runReportExport(
      createConfig({
        type: "users",
        format: "csv",
        outputPath,
        filters: {
          startDate: "2024-01-01",
          endDate: "2024-01-31",
          dateField: "created",
        },
      }),
      new Logger()
    );

    const csv = readFileSync(outputPath, "utf-8");
    expect(csv).toContain("User 456");
    expect(csv).toContain("user456@example.com");
  });

  it("resolves requester and assignee names for ticket CSV reports", async () => {
    const outputPath = join(tempDir, "tickets.csv");
    (fetch as unknown as Mock)
      .mockResolvedValueOnce(createResponse([createTicket(123)]))
      .mockResolvedValueOnce(
        createUsersResponse([
          { id: 1, name: "Requester One", email: "requester@example.com" },
          { id: 2, name: "Assignee Two", email: "assignee@example.com" },
        ])
      );

    await runReportExport(
      createConfig({
        type: "tickets",
        format: "csv",
        outputPath,
        filters: {
          startDate: "2024-01-01",
          endDate: "2024-01-31",
          dateField: "created",
        },
      }),
      new Logger()
    );

    const csv = readFileSync(outputPath, "utf-8");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as unknown as Mock).mock.calls[1]![0]).toBe(
      "https://example.zendesk.com/api/v2/users/show_many.json?ids=1,2"
    );
    expect(csv).toContain("Requester One");
    expect(csv).toContain("requester@example.com");
    expect(csv).toContain("Assignee Two");
    expect(csv).toContain("assignee@example.com");
  });

  it("resolves requester and assignee names for incremental ticket CSV exports", async () => {
    const outputPath = join(tempDir, "incremental-tickets.csv");
    (fetch as unknown as Mock)
      .mockResolvedValueOnce(
        createIncrementalTicketsResponse([createTicket(123)], {
          afterCursor: "cursor-1",
          endOfStream: true,
        })
      )
      .mockResolvedValueOnce(
        createUsersResponse([
          { id: 1, name: "Requester One", email: "requester@example.com" },
          { id: 2, name: "Assignee Two", email: "assignee@example.com" },
        ])
      );

    await runTicketExport(createTicketConfig(outputPath), new Logger());

    const csv = readFileSync(outputPath, "utf-8");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as unknown as Mock).mock.calls[1]![0]).toBe(
      "https://example.zendesk.com/api/v2/users/show_many.json?ids=1,2"
    );
    expect(csv).toContain("Requester One");
    expect(csv).toContain("requester@example.com");
    expect(csv).toContain("Assignee Two");
    expect(csv).toContain("assignee@example.com");
  });

  it("exports tickets from every incremental page without writing a failure log", async () => {
    const outputPath = join(tempDir, "multi-page-tickets.csv");
    (fetch as unknown as Mock)
      .mockResolvedValueOnce(
        createIncrementalTicketsResponse([createTicket(101)], {
          afterCursor: "cursor-1",
          endOfStream: false,
        })
      )
      .mockResolvedValueOnce(
        createIncrementalTicketsResponse([createTicket(102)], {
          afterCursor: "cursor-2",
          endOfStream: true,
        })
      )
      .mockResolvedValueOnce(createUsersResponse([]));

    await runTicketExport(createTicketConfig(outputPath), new Logger());

    const rows = readFileSync(outputPath, "utf-8").trim().split("\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toMatch(/^101,/);
    expect(rows[2]).toMatch(/^102,/);
    expect(existsSync(join(tempDir, "failures"))).toBe(true);
    expect(readdirSync(join(tempDir, "failures"))).toEqual([]);
  });
});

function createTicket(id: number): ZendeskTicket {
  return {
    id,
    url: `https://example.zendesk.com/api/v2/tickets/${id}.json`,
    subject: `Ticket ${id}`,
    raw_subject: `Ticket ${id}`,
    description: "Description",
    status: "open",
    priority: "normal",
    type: "question",
    tags: ["support"],
    via: null,
    created_at: "2024-01-10T00:00:00Z",
    updated_at: "2024-01-15T00:00:00Z",
    due_at: null,
    requester_id: 1,
    submitter_id: 1,
    assignee_id: 2,
    organization_id: null,
    group_id: null,
    brand_id: null,
    satisfaction_rating: null,
    custom_fields: [],
  };
}

function createUsersResponse(
  users: Array<{ id: number; name: string; email: string | null }>
) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ users }),
    text: async () => JSON.stringify({ users }),
    headers: new Headers(),
  } as unknown as Response;
}

// Mirrors the real cursor-based incremental export payload (top-level
// after_url / after_cursor / end_of_stream, no meta or links).
function createIncrementalTicketsResponse(
  tickets: ZendeskTicket[],
  page: { afterCursor: string; endOfStream: boolean }
) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      tickets,
      after_url: `https://example.zendesk.com/api/v2/incremental/tickets/cursor.json?cursor=${page.afterCursor}`,
      after_cursor: page.afterCursor,
      before_url: null,
      before_cursor: null,
      end_of_stream: page.endOfStream,
    }),
    text: async () => JSON.stringify({ tickets }),
    headers: new Headers(),
  } as unknown as Response;
}

function createUser(id: number): ZendeskUser {
  return {
    id,
    url: `https://example.zendesk.com/api/v2/users/${id}.json`,
    email: `user${id}@example.com`,
    name: `User ${id}`,
    external_id: null,
    alias: null,
    role: "end-user",
    custom_role_id: null,
    active: true,
    verified: true,
    suspended: false,
    chat_only: false,
    organization_id: null,
    default_group_id: null,
    locale: "en-US",
    locale_id: 1,
    time_zone: "UTC",
    phone: null,
    shared_phone_number: null,
    photo: null,
    details: null,
    notes: null,
    signature: null,
    ticket_restriction: null,
    only_private_comments: false,
    restricted_agent: false,
    tags: [],
    user_fields: {},
    created_at: "2024-01-10T00:00:00Z",
    updated_at: "2024-01-15T00:00:00Z",
    last_login_at: null,
    moderator: false,
    report_csv: false,
    shared: false,
    shared_agent: false,
    two_factor_auth_enabled: null,
  };
}
