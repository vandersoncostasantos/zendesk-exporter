import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { ZendeskSearchExportClient } from "../../src/services/search-export-client.ts";
import { Logger } from "../../src/utils/logger.ts";

describe("ZendeskSearchExportClient", () => {
  const originalFetch = global.fetch;
  const baseUrl = "https://example.zendesk.com/api/v2";
  const logger = new Logger();

  beforeEach(() => {
    vi.restoreAllMocks();
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  const createResponse = (body: unknown, status = 200) =>
    ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body),
      headers: new Headers(),
    } as unknown as Response);

  it("fetches user reports with cursor pagination and date query", async () => {
    (fetch as unknown as Mock)
      .mockResolvedValueOnce(
        createResponse({
          results: [{ id: 1, name: "Ada", result_type: "user" }],
          links: {
            next: `${baseUrl}/search/export?page%5Bafter%5D=cursor-1`,
            prev: null,
          },
          meta: { has_more: true, after_cursor: "cursor-1" },
        })
      )
      .mockResolvedValueOnce(
        createResponse({
          results: [{ id: 2, name: "Grace", result_type: "user" }],
          links: { next: null, prev: null },
          meta: { has_more: false, after_cursor: "cursor-2" },
        })
      );

    const client = new ZendeskSearchExportClient(
      "example",
      "agent@example.com",
      "token",
      logger
    );

    const result = await client.fetchReportResults({
      type: "users",
      filters: {
        dateField: "created",
        startDate: "2024-01-01",
        endDate: "2024-01-31",
      },
    });

    expect(fetch).toHaveBeenCalledTimes(2);
    const firstUrl = new URL((fetch as unknown as Mock).mock.calls[0]![0]);
    expect(firstUrl.origin + firstUrl.pathname).toBe(
      `${baseUrl}/search/export`
    );
    expect(firstUrl.searchParams.get("filter[type]")).toBe("user");
    expect(firstUrl.searchParams.get("page[size]")).toBe("100");
    expect(firstUrl.searchParams.get("query")).toBe(
      "created>2024-01-01 created<2024-01-31"
    );
    expect(result).toEqual([
      { id: 1, name: "Ada", result_type: "user" },
      { id: 2, name: "Grace", result_type: "user" },
    ]);
  });

  it("throws a clear error for invalid credentials", async () => {
    (fetch as unknown as Mock).mockResolvedValue(
      createResponse({ error: "Unauthorized" }, 401)
    );

    const client = new ZendeskSearchExportClient(
      "example",
      "agent@example.com",
      "token",
      logger
    );

    await expect(
      client.fetchReportResults({
        type: "tickets",
        filters: {
          dateField: "updated",
          startDate: "2024-01-01",
          endDate: "2024-01-31",
        },
      })
    ).rejects.toThrow("Invalid credentials");
  });

  it("refuses non-HTTPS or cross-origin next links without sending credentials", async () => {
    (fetch as unknown as Mock).mockResolvedValueOnce(
      createResponse({
        results: [{ id: 1, name: "Ada", result_type: "user" }],
        links: {
          next: "http://example.zendesk.com/api/v2/search/export?page=2",
          prev: null,
        },
        meta: { has_more: true, after_cursor: "cursor-1" },
      })
    );

    const client = new ZendeskSearchExportClient(
      "example",
      "agent@example.com",
      "token",
      logger
    );

    await expect(
      client.fetchReportResults({
        type: "users",
        filters: {
          dateField: "created",
          startDate: "2024-01-01",
          endDate: "2024-01-31",
        },
      })
    ).rejects.toThrow("Refusing to send credentials to unexpected URL origin");
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
