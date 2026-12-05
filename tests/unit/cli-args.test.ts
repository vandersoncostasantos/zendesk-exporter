import { describe, expect, it } from "vitest";
import {
  isCliHelpError,
  parseReportArgs,
  resolveReportConfig,
} from "../../src/cli/args.ts";

describe("CLI report arguments", () => {
  it("parses report options with csv as the default format", () => {
    const parsed = parseReportArgs([
      "report",
      "--type",
      "users",
      "--from",
      "2024-01-01",
      "--to",
      "2024-01-31",
      "--date-field",
      "created",
      "--output",
      "reports/users.csv",
    ]);

    expect(parsed).toEqual({
      command: "report",
      options: {
        type: "users",
        from: "2024-01-01",
        to: "2024-01-31",
        dateField: "created",
        format: "csv",
        output: "reports/users.csv",
      },
    });
  });

  it("rejects json format for user reports because only csv is supported", () => {
    expect(() =>
      resolveReportConfig(
        {
          ZENDESK_SUBDOMAIN: "example",
          ZENDESK_EMAIL: "agent@example.com",
          ZENDESK_API_TOKEN: "token",
        },
        {
          type: "users",
          from: "2024-01-01",
          to: "2024-01-31",
          dateField: "updated",
          format: "json",
        }
      )
    ).toThrow("JSON output is only supported for ticket reports");
  });

  it("resolves CLI report config with CLI output taking precedence", () => {
    const config = resolveReportConfig(
      {
        ZENDESK_SUBDOMAIN: "example",
        ZENDESK_EMAIL: "agent@example.com",
        ZENDESK_API_TOKEN: "token",
        OUTPUT_FILE: "env-users.csv",
      },
      {
        type: "tickets",
        from: "2024-01-01T00:00:00Z",
        to: "2024-02-01T00:00:00Z",
        dateField: "updated",
        format: "json",
        output: "cli-tickets.json",
      }
    );

    expect(config).toMatchObject({
      subdomain: "example",
      email: "agent@example.com",
      apiToken: "token",
      exportMode: "report",
      report: {
        type: "tickets",
        format: "json",
        outputPath: "cli-tickets.json",
        filters: {
          startDate: "2024-01-01T00:00:00Z",
          endDate: "2024-02-01T00:00:00Z",
          dateField: "updated",
        },
      },
    });
  });

  it("identifies commander help exits as successful help output", () => {
    let caught: unknown;

    try {
      parseReportArgs(["report", "--help"]);
    } catch (error) {
      caught = error;
    }

    expect(isCliHelpError(caught)).toBe(true);
  });
});
