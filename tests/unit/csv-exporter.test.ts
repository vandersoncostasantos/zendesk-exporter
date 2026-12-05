import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { CSVExporter } from "../../src/services/csv-exporter.ts";
import { Logger } from "../../src/utils/logger.ts";
import type { ZendeskTicket, ZendeskUser } from "../../src/types/zendesk.ts";
import { readFileSync, unlinkSync, existsSync } from "fs";

describe("CSVExporter", () => {
  let exporter: CSVExporter;
  let logger: Logger;
  const testOutputFile = "test_output.csv";

  beforeEach(() => {
    logger = new Logger();
    exporter = new CSVExporter(logger);
  });

  afterEach(() => {
    if (existsSync(testOutputFile)) {
      unlinkSync(testOutputFile);
    }
  });

  describe("exportToCSV", () => {
    it("should create CSV file with headers", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "Test User",
          email: "test@example.com",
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
      ];

      await exporter.exportToCSV(users, testOutputFile);

      expect(existsSync(testOutputFile)).toBe(true);
      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("id");
      expect(content).toContain("name");
      expect(content).toContain("email");
    });

    it("should export user data correctly", async () => {
      const users: ZendeskUser[] = [
        {
          id: 123,
          name: "John Doe",
          email: "john@example.com",
          url: "https://test.zendesk.com/api/v2/users/123.json",
          role: "agent",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 456,
          default_group_id: 789,
          locale: "en-US",
          locale_id: 1,
          time_zone: "Pacific Time (US & Canada)",
          phone: "+1234567890",
          shared_phone_number: null,
          photo: {
            url: "https://example.com/photo.jpg",
            id: 1,
            file_name: "photo.jpg",
            content_url: "https://example.com/photo.jpg",
            content_type: "image/jpeg",
            size: 1024,
            width: 100,
            height: 100,
            inline: false,
          },
          external_id: "ext-123",
          alias: "Johnny",
          custom_role_id: null,
          details: "Test details",
          notes: "Test notes",
          signature: "Best regards",
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: ["vip", "premium"],
          user_fields: { department: "Sales" },
          created_at: "2023-01-01T00:00:00Z",
          updated_at: "2023-01-02T00:00:00Z",
          last_login_at: "2023-01-03T00:00:00Z",
          moderator: false,
          report_csv: true,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: true,
        },
      ];

      await exporter.exportToCSV(users, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("John Doe");
      expect(content).toContain("john@example.com");
      expect(content).toContain("agent");
      expect(content).toContain("vip;premium");
    });

    it("should handle null and undefined values", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "Test User",
          email: null,
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "end-user",
          active: true,
          verified: false,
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
          two_factor_auth_enabled: null,
        },
      ];

      await exporter.exportToCSV(users, testOutputFile);

      expect(existsSync(testOutputFile)).toBe(true);
      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("Test User");
    });

    it("should escape special characters in CSV", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: 'User, With "Quotes"',
          email: "test@example.com",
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
          details: "Line 1\nLine 2",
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
      ];

      await exporter.exportToCSV(users, testOutputFile);

      expect(existsSync(testOutputFile)).toBe(true);
    });

    it("should handle multiple users", async () => {
      const users: ZendeskUser[] = Array.from({ length: 5 }, (_, i) => ({
        id: i + 1,
        name: `User ${i + 1}`,
        email: `user${i + 1}@example.com`,
        url: `https://test.zendesk.com/api/v2/users/${i + 1}.json`,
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
      }));

      await exporter.exportToCSV(users, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      const lines = content.trim().split("\n");
      expect(lines.length).toBeGreaterThan(5);
    });

    it("should stringify user_fields as JSON", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "Test User",
          email: "test@example.com",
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
          user_fields: {
            department: "Engineering",
            team_lead: true,
            employee_id: 12345,
          },
          created_at: "2023-01-01T00:00:00Z",
          updated_at: "2023-01-01T00:00:00Z",
          last_login_at: null,
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ];

      await exporter.exportToCSV(users, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("Engineering");
    });
  });

  describe("exportCompactToCSV", () => {
    it("should create compact CSV with only 11 fields", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "Test User",
          email: "test@example.com",
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "end-user",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 123,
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
          last_login_at: "2023-01-02T00:00:00Z",
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ];

      const orgNames = new Map([[123, "Acme Corp"]]);
      await exporter.exportCompactToCSV(users, orgNames, testOutputFile);

      expect(existsSync(testOutputFile)).toBe(true);
      const content = readFileSync(testOutputFile, "utf-8");
      const lines = content.trim().split("\n");
      const headers = lines[0].split(",");

      // Should have exactly 11 headers
      expect(headers).toHaveLength(11);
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
    });

    it("should include organization names in compact export", async () => {
      const users: ZendeskUser[] = [
        {
          id: 123,
          name: "John Doe",
          email: "john@example.com",
          url: "https://test.zendesk.com/api/v2/users/123.json",
          role: "agent",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 456,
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
          last_login_at: "2023-01-03T00:00:00Z",
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ];

      const orgNames = new Map([[456, "Widget Inc"]]);
      await exporter.exportCompactToCSV(users, orgNames, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("John Doe");
      expect(content).toContain("john@example.com");
      expect(content).toContain("Widget Inc");
    });

    it("should handle users without organizations", async () => {
      const users: ZendeskUser[] = [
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
      ];

      const orgNames = new Map();
      await exporter.exportCompactToCSV(users, orgNames, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("Solo User");
      // Should have empty organization fields
      const lines = content.trim().split("\n");
      expect(lines.length).toBe(2); // Header + 1 data row
    });

    it("should handle missing organization names gracefully", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "Test User",
          email: "test@example.com",
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "end-user",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: 999, // Organization not in map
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
      ];

      const orgNames = new Map([[123, "Other Org"]]);
      await exporter.exportCompactToCSV(users, orgNames, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      expect(content).toContain("Test User");
      expect(content).toContain("999"); // organization_id should be present
      // organization_name should be empty for missing org
    });

    it("should not include extra fields in compact mode", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "Test User",
          email: "test@example.com",
          url: "https://test.zendesk.com/api/v2/users/1.json",
          role: "end-user",
          active: true,
          verified: true,
          suspended: false,
          chat_only: false,
          organization_id: null,
          default_group_id: 789,
          locale: "en-US",
          locale_id: 1,
          time_zone: "Pacific Time (US & Canada)",
          phone: "+1234567890",
          shared_phone_number: null,
          photo: null,
          external_id: "ext-123",
          alias: "Tester",
          custom_role_id: null,
          details: "Some details",
          notes: "Some notes",
          signature: "Signature",
          ticket_restriction: null,
          only_private_comments: false,
          restricted_agent: false,
          tags: ["vip", "premium"],
          user_fields: { department: "Sales" },
          created_at: "2023-01-01T00:00:00Z",
          updated_at: "2023-01-01T00:00:00Z",
          last_login_at: "2023-01-03T00:00:00Z",
          moderator: false,
          report_csv: false,
          shared: false,
          shared_agent: false,
          two_factor_auth_enabled: false,
        },
      ];

      const orgNames = new Map();
      await exporter.exportCompactToCSV(users, orgNames, testOutputFile);

      const content = readFileSync(testOutputFile, "utf-8");
      // Should NOT contain fields that are not in compact mode
      expect(content).not.toContain("default_group_id");
      expect(content).not.toContain("phone");
      expect(content).not.toContain("external_id");
      expect(content).not.toContain("alias");
      expect(content).not.toContain("details");
      expect(content).not.toContain("tags");
      expect(content).not.toContain("user_fields");
    });
  });

  describe("exportTicketsToCSV", () => {
    it("should export the standard ticket report columns with resolved names", async () => {
      const tickets: ZendeskTicket[] = [
        {
          id: 321,
          url: "https://test.zendesk.com/api/v2/tickets/321.json",
          subject: "Billing question",
          raw_subject: "Billing question",
          description: "Need help",
          status: "open",
          priority: "high",
          type: "question",
          tags: ["billing", "vip"],
          via: null,
          created_at: "2026-05-01T10:00:00Z",
          updated_at: "2026-05-02T11:00:00Z",
          due_at: null,
          requester_id: 11,
          submitter_id: 11,
          assignee_id: 22,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [
            { id: 1001, value: "gold" },
            { id: 1002, value: 42 },
            { id: 1003, value: ["a", "b"] },
          ],
        },
      ];

      await exporter.exportTicketsToCSV(tickets, testOutputFile, {
        usersById: new Map([
          [
            11,
            {
              name: "Requester Name",
              email: "requester@example.com",
            },
          ],
          [
            22,
            {
              name: "Assignee Name",
              email: "assignee@example.com",
            },
          ],
        ]),
      });

      const content = readFileSync(testOutputFile, "utf-8");
      const [headerLine] = content.replace(/^\uFEFF/, "").split(/\r?\n/);

      expect(headerLine).toBe(
        [
          "id",
          "subject",
          "status",
          "priority",
          "type",
          "request_id",
          "request_name",
          "request_email",
          "assignee_id",
          "assignee_name",
          "assignee_email",
          "created_at",
          "updated_at",
          "tags",
          "custom_fields",
          "url",
        ].join(",")
      );
      expect(content).toContain("Requester Name");
      expect(content).toContain("requester@example.com");
      expect(content).toContain("Assignee Name");
      expect(content).toContain("assignee@example.com");
      expect(content).toContain("billing | vip");
      expect(content).toContain('1001=gold | 1002=42 | 1003=[""a"",""b""]');
      expect(content).not.toContain("submitter_id");
      expect(content).not.toContain("organization_id");
      expect(content).not.toContain("satisfaction_rating");
    });

    it("neutralizes CSV formula-injection prefixes across exported cells", async () => {
      const users: ZendeskUser[] = [
        {
          id: 1,
          name: "=CMD|'/C calc'!A0",
          email: "safe@example.com",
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
          phone: "+HYPERLINK(\"https://example.org\")",
          shared_phone_number: null,
          photo: null,
          external_id: "-1+1",
          alias: "@SUM(A1)",
          custom_role_id: null,
          details: "\t=1+1",
          notes: "Normal note",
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
      ];

      await exporter.exportToCSV(users, testOutputFile);
      const userCsv = readFileSync(testOutputFile, "utf-8");

      expect(userCsv).toContain("'=CMD|'/C calc'!A0");
      expect(userCsv).toContain("'+HYPERLINK");
      expect(userCsv).toContain("'-1+1");
      expect(userCsv).toContain("'@SUM(A1)");
      expect(userCsv).toContain("'\t=1+1");
      expect(userCsv).toContain("Normal note");

      const tickets: ZendeskTicket[] = [
        {
          id: 99,
          url: "https://test.zendesk.com/api/v2/tickets/99.json",
          subject: "=1+1",
          raw_subject: "=1+1",
          description: "desc",
          status: "open",
          priority: null,
          type: null,
          tags: [],
          via: null,
          created_at: "2024-01-01T00:00:00Z",
          updated_at: "2024-01-01T00:00:00Z",
          due_at: null,
          requester_id: 1,
          submitter_id: null,
          assignee_id: null,
          organization_id: null,
          group_id: null,
          brand_id: null,
          satisfaction_rating: null,
          custom_fields: [],
        },
      ];

      await exporter.exportTicketsToCSV(tickets, testOutputFile, {
        usersById: new Map([[1, { name: "@Admin", email: "user@example.com" }]]),
      });
      const ticketCsv = readFileSync(testOutputFile, "utf-8");
      expect(ticketCsv).toContain("'=1+1");
      expect(ticketCsv).toContain("'@Admin");
    });
  });
});
