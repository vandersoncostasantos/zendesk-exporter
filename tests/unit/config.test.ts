import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { loadConfig } from "../../src/config/env.ts";
import type { TicketExportConfig } from "../../src/types/zendesk.ts";

describe("Config", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    // Clear all the relevant env vars to start fresh
    delete process.env.ZENDESK_SUBDOMAIN;
    delete process.env.ZENDESK_EMAIL;
    delete process.env.ZENDESK_API_TOKEN;
    delete process.env.OUTPUT_FILE;
    delete process.env.EXPORT_MODE;
    delete process.env.TICKET_EXPORT_FORMAT;
    delete process.env.TICKET_OUTPUT_PATH;
    delete process.env.TICKET_JSON_OUTPUT_PATH;
    delete process.env.TICKET_FAILURE_LOG_DIR;
    delete process.env.TICKET_SUMMARY_LOG_DIR;
    delete process.env.TICKET_FAILURE_ARCHIVE_DIR;
    delete process.env.TICKET_FILTER_START_DATE;
    delete process.env.TICKET_FILTER_END_DATE;
    delete process.env.TICKET_FILTER_STATUS;
  });

  afterEach(() => {
    // Restore original env
    Object.assign(process.env, originalEnv);
  });

  describe("loadConfig", () => {
    it("should load configuration from environment variables", () => {
      delete process.env.EXPORT_MODE;
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.OUTPUT_FILE = "custom_output.csv";
      process.env.EXPORT_MODE = "full";

      const config = loadConfig();

      if (config.exportMode === "tickets") {
        throw new Error("Expected user export configuration");
      }

      expect(config.subdomain).toBe("test-subdomain");
      expect(config.email).toBe("test@example.com");
      expect(config.apiToken).toBe("test-token-123");
      expect(config.outputFile).toBe("custom_output.csv");
      expect(config.exportMode).toBe("full");
    });

    it("should use default output file when not specified", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      delete process.env.OUTPUT_FILE;

      const config = loadConfig();

      if (config.exportMode === "tickets") {
        throw new Error("Expected user export configuration");
      }

      expect(config.outputFile).toBe("users_export.csv");
    });

    it("should default to full export mode when not specified", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      delete process.env.EXPORT_MODE;

      const config = loadConfig();

      if (config.exportMode === "tickets") {
        throw new Error("Expected user export configuration");
      }

      expect(config.exportMode).toBe("full");
    });

    it("should accept compact export mode", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.EXPORT_MODE = "compact";

      const config = loadConfig();

      if (config.exportMode === "tickets") {
        throw new Error("Expected user export configuration");
      }

      expect(config.exportMode).toBe("compact");
    });

    it("should handle case-insensitive export mode", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.EXPORT_MODE = "COMPACT";

      const config = loadConfig();

      if (config.exportMode === "tickets") {
        throw new Error("Expected user export configuration");
      }

      expect(config.exportMode).toBe("compact");
    });

    it("should throw error for invalid export mode", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.EXPORT_MODE = "invalid-mode";

      expect(() => loadConfig()).toThrow("Invalid EXPORT_MODE");
    });

    it("should throw error when ZENDESK_SUBDOMAIN is missing", () => {
      delete process.env.ZENDESK_SUBDOMAIN;
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";

      expect(() => loadConfig()).toThrow("ZENDESK_SUBDOMAIN is required");
    });

    it("should throw error when ZENDESK_EMAIL is missing", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      delete process.env.ZENDESK_EMAIL;
      process.env.ZENDESK_API_TOKEN = "test-token-123";

      expect(() => loadConfig()).toThrow("ZENDESK_EMAIL is required");
    });

    it("should throw error when ZENDESK_API_TOKEN is missing", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      delete process.env.ZENDESK_API_TOKEN;

      expect(() => loadConfig()).toThrow("ZENDESK_API_TOKEN is required");
    });
  });

  describe("ticket export config", () => {
    it("should load ticket config with csv defaults", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.EXPORT_MODE = "tickets";
      process.env.TICKET_EXPORT_FORMAT = "csv";
      process.env.TICKET_OUTPUT_PATH = "custom/tickets.csv";
      process.env.TICKET_FAILURE_LOG_DIR = "logs/failures";
      process.env.TICKET_SUMMARY_LOG_DIR = "logs/summaries";

      const loaded = loadConfig();
      expect(loaded.exportMode).toBe("tickets");
      const config = loaded as TicketExportConfig;

      expect(config.ticket.format).toBe("csv");
      expect(config.ticket.csvOutputPath).toBe("custom/tickets.csv");
      expect(config.ticket.jsonOutputPath).toBeUndefined();
      expect(config.ticket.failureLogDir).toBe("logs/failures");
      expect(config.ticket.summaryDir).toBe("logs/summaries");
      expect(config.ticket.filters).toEqual({});
    });

    it("should load ticket config with json format and filters", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.EXPORT_MODE = "tickets";
      process.env.TICKET_EXPORT_FORMAT = "json";
      process.env.TICKET_JSON_OUTPUT_PATH = "custom/tickets.json";
      process.env.TICKET_FAILURE_LOG_DIR = "logs/failures";
      process.env.TICKET_SUMMARY_LOG_DIR = "logs/summaries";
      process.env.TICKET_FAILURE_ARCHIVE_DIR = "logs/failures/archive";
      process.env.TICKET_FILTER_START_DATE = "2024-01-01";
      process.env.TICKET_FILTER_END_DATE = "2024-02-01";
      process.env.TICKET_FILTER_STATUS = "open";

      const loaded = loadConfig();
      expect(loaded.exportMode).toBe("tickets");
      const config = loaded as TicketExportConfig;

      expect(config.ticket.format).toBe("json");
      expect(config.ticket.jsonOutputPath).toBe("custom/tickets.json");
      expect(config.ticket.failureArchiveDir).toBe("logs/failures/archive");
      expect(config.ticket.filters).toEqual({
        startDate: "2024-01-01",
        endDate: "2024-02-01",
        status: "open",
      });
    });

    it("should throw when ticket format invalid", () => {
      process.env.ZENDESK_SUBDOMAIN = "test-subdomain";
      process.env.ZENDESK_EMAIL = "test@example.com";
      process.env.ZENDESK_API_TOKEN = "test-token-123";
      process.env.EXPORT_MODE = "tickets";
      process.env.TICKET_EXPORT_FORMAT = "xml";
      process.env.TICKET_FAILURE_LOG_DIR = "logs";
      process.env.TICKET_SUMMARY_LOG_DIR = "logs";

      expect(() => loadConfig()).toThrow("Invalid TICKET_EXPORT_FORMAT");
    });
  });
});
