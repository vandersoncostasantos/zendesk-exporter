import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ZendeskClient } from "../../src/services/zendesk-client.ts";
import { OrganizationClient } from "../../src/services/organization-client.ts";
import { CSVExporter } from "../../src/services/csv-exporter.ts";
import { Logger } from "../../src/utils/logger.ts";
import type {
  ZendeskUsersResponse,
  ZendeskOrganizationsResponse,
} from "../../src/types/zendesk.ts";
import { existsSync, unlinkSync, readFileSync } from "fs";

describe("Integration: Full Export Process", () => {
  const testOutputFile = "integration_test_output.csv";

  afterEach(() => {
    if (existsSync(testOutputFile)) {
      unlinkSync(testOutputFile);
    }
    vi.restoreAllMocks();
  });

  it("should successfully export users end-to-end", async () => {
    const logger = new Logger();
    const client = new ZendeskClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );
    const exporter = new CSVExporter(logger);

    const mockResponse: ZendeskUsersResponse = {
      users: [
        {
          id: 1,
          name: "Alice Johnson",
          email: "alice@example.com",
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "agent",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 100,
          default_group_id: 200,
          locale: "en-US",
          locale_id: 1,
          time_zone: "Pacific Time (US & Canada)",
          phone: "+1-555-0101",
          shared_phone_number: null,
          photo: null,
          external_id: "emp-001",
          alias: "AJ",
          custom_role_id: null,
          details: "Senior Support Agent",
          notes: "Available 9-5 PST",
          signature: "Best regards, Alice",
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: ["support", "level-2"],
          user_fields: { department: "Support", team: "Tier 2" },
          created_at: "2023-01-15T10:00:00Z",
          updated_at: "2023-06-20T14:30:00Z",
          last_login_at: "2023-10-18T09:15:00Z",
          moderator: false,
          report_csv: true,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: true,
        },
        {
          id: 2,
          name: "Bob Smith",
          email: "bob@example.com",
          url: "https://test.zendesk.com/api/v2/users/2.json",
          role: "end-user",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 100,
          default_group_id: null,
          locale: "en-US",
          locale_id: 1,
          time_zone: "Eastern Time (US & Canada)",
          phone: null,
          shared_phone_number: null,
          photo: null,
          external_id: null,
          alias: null,
          custom_role_id: null,
          details: null,
          notes: null,
          signature: null,
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: ["customer", "vip"],
          user_fields: {},
          created_at: "2023-03-10T08:30:00Z",
          updated_at: "2023-09-05T16:45:00Z",
          last_login_at: null,
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ],
      meta: {
        has_more: false,
        after_cursor: null,
        before_cursor: null,
      },
      links: {
        prev: null,
        next: null,
      },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockResponse,
      headers: new Headers(),
    } as Response) as any;

    const users = await client.fetchAllUsers();
    await exporter.exportToCSV(users, testOutputFile);

    expect(existsSync(testOutputFile)).toBe(true);
    expect(users).toHaveLength(2);
    expect(users[0]?.name).toBe("Alice Johnson");
    expect(users[1]?.name).toBe("Bob Smith");
  });

  it("should handle large dataset with pagination", async () => {
    const logger = new Logger();
    const client = new ZendeskClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );
    const exporter = new CSVExporter(logger);

    const createMockUser = (id: number) => ({
      id,
      name: `User ${id}`,
      email: `user${id}@example.com`,
      url: `https://test.zendesk.com/api/v2/users/${id}.json`,
      role: "end-user" as const,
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
      external_id: null,
      alias: null,
      custom_role_id: null,
      details: null,
      notes: null,
      signature: null,
      ticket_restriction: null,
      only_private_comments: false,
      restricted_agent: false,
      tags: [],
      user_fields: {},
      created_at: "2023-01-01T00:00:00Z",
      updated_at: "2023-01-01T00:00:00Z",
      last_login_at: null,
      moderator: false,
      report_csv: false,
      shared: false,
      shared_agent: false,
      two_factor_auth_enabled: false,
    });

    const page1Response: ZendeskUsersResponse = {
      users: Array.from({ length: 100 }, (_, i) => createMockUser(i + 1)),
      meta: { has_more: true, after_cursor: "cursor1", before_cursor: null },
      links: {
        prev: null,
        next: "https://test-subdomain.zendesk.com/api/v2/users.json?page[after]=cursor1",
      },
    };

    const page2Response: ZendeskUsersResponse = {
      users: Array.from({ length: 100 }, (_, i) => createMockUser(i + 101)),
      meta: { has_more: true, after_cursor: "cursor2", before_cursor: null },
      links: {
        prev: null,
        next: "https://test-subdomain.zendesk.com/api/v2/users.json?page[after]=cursor2",
      },
    };

    const page3Response: ZendeskUsersResponse = {
      users: Array.from({ length: 50 }, (_, i) => createMockUser(i + 201)),
      meta: { has_more: false, after_cursor: null, before_cursor: null },
      links: { prev: null, next: null },
    };

    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => page1Response,
        headers: new Headers(),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => page2Response,
        headers: new Headers(),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => page3Response,
        headers: new Headers(),
      } as Response) as any;

    const users = await client.fetchAllUsers();
    await exporter.exportToCSV(users, testOutputFile);

    expect(users).toHaveLength(250);
    expect(existsSync(testOutputFile)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("should handle errors gracefully", async () => {
    const logger = new Logger();
    const client = new ZendeskClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => "Unauthorized",
      headers: new Headers(),
    } as Response) as any;

    await expect(client.fetchAllUsers()).rejects.toThrow("Invalid credentials");
  });
});

describe("Integration: Compact Export Process", () => {
  const testOutputFile = "integration_compact_test_output.csv";

  afterEach(() => {
    if (existsSync(testOutputFile)) {
      unlinkSync(testOutputFile);
    }
    vi.restoreAllMocks();
  });

  it("should export compact CSV with organization names", async () => {
    const logger = new Logger();
    const userClient = new ZendeskClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );
    const orgClient = new OrganizationClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );
    const exporter = new CSVExporter(logger);

    const mockUsersResponse: ZendeskUsersResponse = {
      users: [
        {
          id: 1,
          name: "Alice Johnson",
          email: "alice@example.com",
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "agent",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 100,
          default_group_id: 200,
          locale: "en-US",
          locale_id: 1,
          time_zone: "Pacific Time (US & Canada)",
          phone: "+1-555-0101",
          shared_phone_number: null,
          photo: null,
          external_id: "emp-001",
          alias: "AJ",
          custom_role_id: null,
          details: "Senior Support Agent",
          notes: "Available 9-5 PST",
          signature: "Best regards, Alice",
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: ["support", "level-2"],
          user_fields: { department: "Support", team: "Tier 2" },
          created_at: "2023-01-15T10:00:00Z",
          updated_at: "2023-06-20T14:30:00Z",
          last_login_at: "2023-10-18T09:15:00Z",
          moderator: false,
          report_csv: true,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: true,
        },
        {
          id: 2,
          name: "Bob Smith",
          email: "bob@example.com",
          url: "https://test.zendesk.com/api/v2/users/2.json",
          role: "end-user",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 200,
          default_group_id: null,
          locale: "en-US",
          locale_id: 1,
          time_zone: "Eastern Time (US & Canada)",
          phone: null,
          shared_phone_number: null,
          photo: null,
          external_id: null,
          alias: null,
          custom_role_id: null,
          details: null,
          notes: null,
          signature: null,
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: ["customer", "vip"],
          user_fields: {},
          created_at: "2023-03-10T08:30:00Z",
          updated_at: "2023-09-05T16:45:00Z",
          last_login_at: "2023-09-10T12:00:00Z",
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ],
      meta: { has_more: false, after_cursor: null, before_cursor: null },
      links: { prev: null, next: null },
    };

    const mockOrgsResponse: ZendeskOrganizationsResponse = {
      organizations: [
        {
          id: 100,
          name: "Acme Corporation",
          url: "https://test.zendesk.com/api/v2/organizations/100.json",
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
          id: 200,
          name: "Widget Industries",
          url: "https://test.zendesk.com/api/v2/organizations/200.json",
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

    // Mock users fetch
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockUsersResponse,
        headers: new Headers(),
      } as Response)
      // Mock organizations fetch
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockOrgsResponse,
        headers: new Headers(),
      } as Response) as any;

    const users = await userClient.fetchAllUsers();
    const orgIds = users
      .map((u) => u.organization_id)
      .filter((id): id is number => id !== null);
    const orgNames = await orgClient.fetchOrganizationsByIds(orgIds);
    await exporter.exportCompactToCSV(users, orgNames, testOutputFile);

    expect(existsSync(testOutputFile)).toBe(true);

    const content = readFileSync(testOutputFile, "utf-8");
    const lines = content.trim().split("\n");

    // Check headers (exactly 11 columns)
    const headers = lines[0];
    expect(headers).toContain("id");
    expect(headers).toContain("name");
    expect(headers).toContain("email");
    expect(headers).toContain("role");
    expect(headers).toContain("active");
    expect(headers).toContain("verified");
    expect(headers).toContain("suspended");
    expect(headers).toContain("organization_id");
    expect(headers).toContain("organization_name");
    expect(headers).toContain("created_at");
    expect(headers).toContain("last_login_at");

    // Check organization names are present
    expect(content).toContain("Acme Corporation");
    expect(content).toContain("Widget Industries");

    // Check user data
    expect(content).toContain("Alice Johnson");
    expect(content).toContain("Bob Smith");

    // Ensure extra fields are NOT present
    expect(headers).not.toContain("phone");
    expect(headers).not.toContain("details");
    expect(headers).not.toContain("tags");
    expect(headers).not.toContain("user_fields");
  });

  it("should handle users without organizations in compact mode", async () => {
    const logger = new Logger();
    const userClient = new ZendeskClient(
      "test-subdomain",
      "test@example.com",
      "test-token",
      logger
    );
    const exporter = new CSVExporter(logger);

    const mockUsersResponse: ZendeskUsersResponse = {
      users: [
        {
          id: 1,
          name: "Solo User",
          email: "solo@example.com",
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "end-user",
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
          external_id: null,
          alias: null,
          custom_role_id: null,
          details: null,
          notes: null,
          signature: null,
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: [],
          user_fields: {},
          created_at: "2023-01-01T00:00:00Z",
          updated_at: "2023-01-01T00:00:00Z",
          last_login_at: null,
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ],
      meta: { has_more: false, after_cursor: null, before_cursor: null },
      links: { prev: null, next: null },
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => mockUsersResponse,
      headers: new Headers(),
    } as Response) as any;

    const users = await userClient.fetchAllUsers();
    await exporter.exportCompactToCSV(users, new Map(), testOutputFile);

    expect(existsSync(testOutputFile)).toBe(true);

    const content = readFileSync(testOutputFile, "utf-8");
    expect(content).toContain("Solo User");

    const lines = content.trim().split("\n");
    expect(lines.length).toBe(2); // Header + 1 data row
  });
});
