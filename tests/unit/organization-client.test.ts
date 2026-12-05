import { describe, it, expect, beforeEach, vi } from "vitest";
import { OrganizationClient } from "../../src/services/organization-client.ts";
import { Logger } from "../../src/utils/logger.ts";
import type { ZendeskOrganizationsResponse } from "../../src/types/zendesk.ts";

// Type-safe fetch mock helper
const mockFetch = (response: any) => {
  global.fetch = vi.fn().mockResolvedValue(response) as any;
};

const mockFetchImpl = (impl: () => any) => {
  global.fetch = vi.fn().mockImplementation(impl) as any;
};

describe("OrganizationClient", () => {
  let client: OrganizationClient;
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger();
    client = new OrganizationClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );
    vi.clearAllMocks();
  });

  describe("fetchOrganizationsByIds", () => {
    it("should return empty map for empty array", async () => {
      const result = await client.fetchOrganizationsByIds([]);
      expect(result.size).toBe(0);
    });

    it("should return empty map when all IDs are null/undefined", async () => {
      const result = await client.fetchOrganizationsByIds([
        null as any,
        undefined as any,
      ]);
      expect(result.size).toBe(0);
    });

    it("should fetch organizations and return name map", async () => {
      const mockResponse: ZendeskOrganizationsResponse = {
        organizations: [
          {
            id: 123,
            name: "Acme Corp",
            url: "https://test.zendesk.com/api/v2/organizations/123.json",
            external_id: null,
            created_at: "2023-01-01T00:00:00Z",
            updated_at: "2023-01-01T00:00:00Z",
            domain_names: ["acme.com"],
            details: null,
            notes: null,
            group_id: null,
            shared_tickets: false,
            shared_comments: false,
            tags: [],
          },
          {
            id: 456,
            name: "Widget Inc",
            url: "https://test.zendesk.com/api/v2/organizations/456.json",
            external_id: null,
            created_at: "2023-01-01T00:00:00Z",
            updated_at: "2023-01-01T00:00:00Z",
            domain_names: ["widget.com"],
            details: null,
            notes: null,
            group_id: null,
            shared_tickets: false,
            shared_comments: false,
            tags: [],
          },
        ],
      };

      mockFetch({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      const result = await client.fetchOrganizationsByIds([123, 456]);

      expect(result.size).toBe(2);
      expect(result.get(123)).toBe("Acme Corp");
      expect(result.get(456)).toBe("Widget Inc");
    });

    it("should handle duplicate IDs", async () => {
      const mockResponse: ZendeskOrganizationsResponse = {
        organizations: [
          {
            id: 123,
            name: "Acme Corp",
            url: "https://test.zendesk.com/api/v2/organizations/123.json",
            external_id: null,
            created_at: "2023-01-01T00:00:00Z",
            updated_at: "2023-01-01T00:00:00Z",
            domain_names: [],
            details: null,
            notes: null,
            group_id: null,
            shared_tickets: false,
            shared_comments: false,
            tags: [],
          },
        ],
      };

      mockFetch({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      const result = await client.fetchOrganizationsByIds([123, 123, 123]);

      expect(result.size).toBe(1);
      expect(result.get(123)).toBe("Acme Corp");
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it("should batch requests when more than 100 IDs", async () => {
      let callCount = 0;
      mockFetchImpl(() => {
        callCount++;
        const offset = (callCount - 1) * 100;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            organizations: Array.from(
              { length: callCount === 1 ? 100 : 50 },
              (_, i) => ({
                id: offset + i + 1,
                name: `Organization ${offset + i + 1}`,
                url: `https://test.zendesk.com/api/v2/organizations/${
                  offset + i + 1
                }.json`,
                external_id: null,
                created_at: "2023-01-01T00:00:00Z",
                updated_at: "2023-01-01T00:00:00Z",
                domain_names: [],
                details: null,
                notes: null,
                group_id: null,
                shared_tickets: false,
                shared_comments: false,
                tags: [],
              })
            ),
          }),
        });
      });

      const ids = Array.from({ length: 150 }, (_, i) => i + 1);
      const result = await client.fetchOrganizationsByIds(ids);

      expect(fetch).toHaveBeenCalledTimes(2);
      expect(result.size).toBe(150);
    });

    it("should handle 429 rate limit", async () => {
      let callCount = 0;
      mockFetchImpl(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.resolve({
            ok: false,
            status: 429,
            headers: new Map([["Retry-After", "1"]]),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            organizations: [
              {
                id: 123,
                name: "Test Org",
                url: "https://test.zendesk.com/api/v2/organizations/123.json",
                external_id: null,
                created_at: "2023-01-01T00:00:00Z",
                updated_at: "2023-01-01T00:00:00Z",
                domain_names: [],
                details: null,
                notes: null,
                group_id: null,
                shared_tickets: false,
                shared_comments: false,
                tags: [],
              },
            ],
          }),
        });
      });

      const result = await client.fetchOrganizationsByIds([123]);

      expect(result.size).toBe(1);
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it("should handle 401 unauthorized gracefully", async () => {
      mockFetch({
        ok: false,
        status: 401,
      });

      const result = await client.fetchOrganizationsByIds([123]);
      expect(result.size).toBe(0);
    });

    it("should handle 403 forbidden gracefully", async () => {
      mockFetch({
        ok: false,
        status: 403,
      });

      const result = await client.fetchOrganizationsByIds([123]);
      expect(result.size).toBe(0);
    });

    it("should handle 404 not found gracefully", async () => {
      mockFetch({
        ok: false,
        status: 404,
      });

      const result = await client.fetchOrganizationsByIds([123]);
      expect(result.size).toBe(0);
    });

    it("should retry on retryable errors", async () => {
      let callCount = 0;
      mockFetchImpl(() => {
        callCount++;
        if (callCount <= 2) {
          return Promise.reject(new Error("Network error"));
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            organizations: [
              {
                id: 123,
                name: "Test Org",
                url: "https://test.zendesk.com/api/v2/organizations/123.json",
                external_id: null,
                created_at: "2023-01-01T00:00:00Z",
                updated_at: "2023-01-01T00:00:00Z",
                domain_names: [],
                details: null,
                notes: null,
                group_id: null,
                shared_tickets: false,
                shared_comments: false,
                tags: [],
              },
            ],
          }),
        });
      });

      const result = await client.fetchOrganizationsByIds([123]);

      expect(result.size).toBe(1);
      expect(fetch).toHaveBeenCalledTimes(3);
    });

    it("should continue with other batches if one fails", async () => {
      let callCount = 0;
      mockFetchImpl(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error("Network error"));
        }
        // Only return orgs for the second batch (callCount === 2), not the third
        const batchNumber = callCount - 1; // 1 for callCount 2
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            organizations: Array.from({ length: 50 }, (_, i) => ({
              id: batchNumber * 100 + i + 1,
              name: `Org ${batchNumber * 100 + i + 1}`,
              url: `https://test.zendesk.com/api/v2/organizations/${
                batchNumber * 100 + i + 1
              }.json`,
              external_id: null,
              created_at: "2023-01-01T00:00:00Z",
              updated_at: "2023-01-01T00:00:00Z",
              domain_names: [],
              details: null,
              notes: null,
              group_id: null,
              shared_tickets: false,
              shared_comments: false,
              tags: [],
            })),
          }),
        });
      });

      const ids = Array.from({ length: 150 }, (_, i) => i + 1);
      const result = await client.fetchOrganizationsByIds(ids);

      // First batch fails, second and third batches each return 50 orgs = 100 total
      expect(result.size).toBe(100);
    });
  });
});
