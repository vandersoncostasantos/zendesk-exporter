import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
  type Mock,
} from "vitest";
import { ZendeskTicketClient } from "../../src/services/ticket-client.ts";
import type {
  ZendeskIncrementalTicketsResponse,
  ZendeskTicketsResponse,
} from "../../src/types/zendesk.ts";
import { Logger } from "../../src/utils/logger.ts";

describe("ZendeskTicketClient", () => {
  const logger = new Logger();
  const baseUrl = "https://test-subdomain.zendesk.com/api/v2";
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.resetModules();
  });

  const cursorUrl = (cursor: string) =>
    `${baseUrl}/incremental/tickets/cursor.json?cursor=${cursor}`;

  // Mirrors the real cursor-based incremental export payload: pagination
  // fields live at the top level, with no `meta`, `links` or `end_time`.
  const createResponse = (data: Partial<ZendeskIncrementalTicketsResponse>) =>
    ({
      ok: true,
      status: 200,
      json: async () => ({
        tickets: [],
        after_url: cursorUrl("cursor-end"),
        after_cursor: "cursor-end",
        before_url: null,
        before_cursor: null,
        end_of_stream: true,
        ...data,
      }),
      headers: new Headers(),
    } as unknown as Response);

  const createShowManyResponse = (data: ZendeskTicketsResponse) =>
    ({
      ok: true,
      status: 200,
      json: async () => data,
      headers: new Headers(),
    } as unknown as Response);

  const createClient = () =>
    new ZendeskTicketClient(
      "test-subdomain",
      "user@example.com",
      "token",
      logger
    );

  it("fetches tickets with provided filters", async () => {
    const ticketResponse = createResponse({
      tickets: [
        {
          id: 1,
          url: `${baseUrl}/tickets/1.json`,
          subject: "Sample",
          raw_subject: "Sample",
          description: "Test",
          status: "open",
          priority: "normal",
          type: "question",
          tags: ["support"],
          via: null,
          created_at: "2024-01-10T00:00:00Z",
          updated_at: "2024-01-15T00:00:00Z",
          due_at: null,
          requester_id: 11,
          submitter_id: 11,
          assignee_id: 22,
          assignee_email: null,
          organization_id: 33,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
          custom_status_id: null,
          allow_attachments: true,
          allow_channelback: true,
          is_public: true,
          has_incidents: false,
          collaborator_ids: [],
          follower_ids: [],
          email_cc_ids: [],
          problem_id: null,
          ticket_form_id: null,
          external_id: null,
          metadata: null,
          generated_timestamp: Date.parse("2024-01-15T00:00:00Z") / 1000,
        },
      ],
    });

    (fetch as unknown as Mock).mockResolvedValue(ticketResponse);

    const client = createClient();

    const result = await client.fetchIncrementalTickets({
      filters: { startDate: "2024-01-01T00:00:00Z", status: "open" },
    });

    const expectedStartEpoch = Math.floor(
      new Date("2024-01-01T00:00:00Z").getTime() / 1000
    );

    expect(fetch).toHaveBeenCalledOnce();
    expect((fetch as unknown as Mock).mock.calls[0]![0]).toBe(
      `${baseUrl}/incremental/tickets/cursor.json?start_time=${expectedStartEpoch}`
    );
    expect(result.tickets).toHaveLength(1);
    expect(result.endOfStream).toBe(true);
  });

  it("handles pagination and aggregates tickets", async () => {
    const firstPage = createResponse({
      tickets: [
        {
          id: 1,
          url: `${baseUrl}/tickets/1.json`,
          subject: "First",
          raw_subject: "First",
          description: "First",
          status: "open",
          priority: "normal",
          type: "question",
          tags: [],
          via: null,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-02T00:00:00Z",
          due_at: null,
          requester_id: 1,
          submitter_id: 1,
          assignee_id: 2,
          assignee_email: null,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
          generated_timestamp: Date.parse("2024-01-02T00:00:00Z") / 1000,
        },
      ],
      after_url: cursorUrl("cursor-1"),
      after_cursor: "cursor-1",
      end_of_stream: false,
    });

    const secondPage = createResponse({
      tickets: [
        {
          id: 2,
          url: `${baseUrl}/tickets/2.json`,
          subject: "Second",
          raw_subject: "Second",
          description: "Second",
          status: "pending",
          priority: "high",
          type: "incident",
          tags: [],
          via: null,
          created_at: "2024-01-03T00:00:00Z",
          updated_at: "2024-01-04T00:00:00Z",
          due_at: null,
          requester_id: 3,
          submitter_id: 3,
          assignee_id: 4,
          assignee_email: null,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
          generated_timestamp: Date.parse("2024-01-04T00:00:00Z") / 1000,
        },
      ],
      after_url: cursorUrl("cursor-2"),
      after_cursor: "cursor-2",
      before_url: cursorUrl("cursor-0"),
      before_cursor: "cursor-0",
      end_of_stream: true,
    });

    (fetch as unknown as Mock)
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);

    const client = createClient();

    const result = await client.fetchIncrementalTickets({
      filters: { status: "pending" },
    });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as unknown as Mock).mock.calls[1]![0]).toBe(
      cursorUrl("cursor-1")
    );
    expect(result.tickets).toHaveLength(1);
    expect(result.tickets[0]?.id).toBe(2);
    expect(result.lastCursor).toBe("cursor-2");
    expect(result.endOfStream).toBe(true);
  });

  it("applies end date filter and stops once the stream passes the end date", async () => {
    const firstPage = createResponse({
      tickets: [
        {
          id: 1,
          url: `${baseUrl}/tickets/1.json`,
          subject: "Should include",
          raw_subject: "Should include",
          description: "",
          status: "open",
          priority: null,
          type: null,
          tags: [],
          via: null,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-05T00:00:00Z",
          due_at: null,
          requester_id: null,
          submitter_id: null,
          assignee_id: null,
          assignee_email: null,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
          generated_timestamp: Date.parse("2024-01-05T00:00:00Z") / 1000,
        },
      ],
      after_url: cursorUrl("cursor-1"),
      after_cursor: "cursor-1",
      end_of_stream: false,
    });

    const secondPage = createResponse({
      tickets: [
        {
          id: 2,
          url: `${baseUrl}/tickets/2.json`,
          subject: "Should omit",
          raw_subject: "Should omit",
          description: "",
          status: "open",
          priority: null,
          type: null,
          tags: [],
          via: null,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-02-10T00:00:00Z",
          due_at: null,
          requester_id: null,
          submitter_id: null,
          assignee_id: null,
          assignee_email: null,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
          generated_timestamp: Date.parse("2024-02-10T00:00:00Z") / 1000,
        },
      ],
      after_url: cursorUrl("cursor-2"),
      after_cursor: "cursor-2",
      end_of_stream: false,
    });

    (fetch as unknown as Mock)
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage);

    const client = createClient();

    const result = await client.fetchIncrementalTickets({
      filters: {
        startDate: "2024-01-01T00:00:00Z",
        endDate: "2024-02-01T00:00:00Z",
      },
    });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.tickets).toHaveLength(1);
    expect(result.tickets[0]?.id).toBe(1);
    expect(result.lastCursor).toBe("cursor-2");
    expect(result.endOfStream).toBe(true);
  });

  it("keeps the after_cursor of the final page for the next sync", async () => {
    (fetch as unknown as Mock).mockResolvedValue(
      createResponse({ after_cursor: "final-cursor", end_of_stream: true })
    );

    const client = createClient();

    const result = await client.fetchIncrementalTickets({ filters: {} });

    expect(fetch).toHaveBeenCalledOnce();
    expect(result.lastCursor).toBe("final-cursor");
    expect(result.endOfStream).toBe(true);
  });

  it("reports an unfinished stream when a page has no after_url before end_of_stream", async () => {
    (fetch as unknown as Mock).mockResolvedValue(
      createResponse({
        after_url: null,
        after_cursor: "cursor-1",
        end_of_stream: false,
      })
    );

    const client = createClient();

    const result = await client.fetchIncrementalTickets({ filters: {} });

    expect(fetch).toHaveBeenCalledOnce();
    expect(result.lastCursor).toBe("cursor-1");
    expect(result.endOfStream).toBe(false);
  });

  it("retries on rate limit", async () => {
    const rateLimited = {
      ok: false,
      status: 429,
      json: async () => ({}),
      text: async () => "rate limit",
      headers: new Headers({ "Retry-After": "0" }),
    } as unknown as Response;

    const success = createResponse({ tickets: [] });

    (fetch as unknown as Mock)
      .mockResolvedValueOnce(rateLimited)
      .mockResolvedValueOnce(success);

    const client = createClient();

    const result = await client.fetchIncrementalTickets({ filters: {} });

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(result.tickets).toHaveLength(0);
  });

  it("uses cursor when provided", async () => {
    const response = createResponse({ tickets: [] });
    (fetch as unknown as Mock).mockResolvedValue(response);

    const client = createClient();

    await client.fetchIncrementalTickets({ cursor: "abc", filters: {} });

    expect(fetch).toHaveBeenCalledWith(
      `${baseUrl}/incremental/tickets/cursor.json?cursor=abc`,
      expect.any(Object)
    );
  });

  it("fetches tickets by ids in batches", async () => {
    const response = createShowManyResponse({
      tickets: [
        {
          id: 1,
          url: `${baseUrl}/tickets/1.json`,
          subject: "One",
          raw_subject: "One",
          description: "",
          status: "open",
          priority: null,
          type: null,
          tags: [],
          via: null,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-01T00:00:00Z",
          due_at: null,
          requester_id: null,
          submitter_id: null,
          assignee_id: null,
          assignee_email: null,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
          generated_timestamp: Date.parse("2024-01-01T00:00:00Z") / 1000,
        },
      ],
    });

    (fetch as unknown as Mock).mockResolvedValue(response);

    const client = createClient();

    const ids = Array.from({ length: 150 }, (_, i) => i + 1);
    await client.fetchTicketsByIds(ids);

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("refuses cross-origin after_url without sending credentials", async () => {
    (fetch as unknown as Mock).mockResolvedValueOnce(
      createResponse({
        after_url: "https://attacker.example.com/api/v2/incremental/tickets/cursor.json",
        after_cursor: "cursor-1",
        end_of_stream: false,
      })
    );

    const client = createClient();

    await expect(client.fetchIncrementalTickets({ filters: {} })).rejects.toThrow(
      "Refusing to send credentials to unexpected URL origin"
    );
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
