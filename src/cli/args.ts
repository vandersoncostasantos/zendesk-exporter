import { Command, Option } from "commander";
import type {
  ReportDateField,
  ReportExportConfig,
  ReportFormat,
  ReportType,
} from "../types/zendesk.ts";

export interface ReportCliOptions {
  type: ReportType;
  from: string;
  to: string;
  dateField: ReportDateField;
  format: ReportFormat;
  output?: string;
}

export interface ParsedReportCommand {
  command: "report";
  options: ReportCliOptions;
}

type EnvSource = Record<string, string | undefined>;

export function parseReportArgs(args: string[]): ParsedReportCommand {
  let parsedOptions: ReportCliOptions | null = null;

  const program = new Command();
  program
    .name("zendesk-exporter")
    .description("Export Zendesk reports")
    .exitOverride()
    .allowExcessArguments(false)
    .allowUnknownOption(false);

  program
    .command("report")
    .description("Generate a users or tickets report")
    .requiredOption("--type <type>", "Report type: users or tickets")
    .requiredOption("--from <date>", "Start date for the report filter")
    .requiredOption("--to <date>", "End date for the report filter")
    .requiredOption(
      "--date-field <field>",
      "Date field to filter by: created or updated"
    )
    .addOption(
      new Option("--format <format>", "Output format")
        .choices(["csv", "json"])
        .default("csv")
    )
    .option("--output <path>", "Output file path")
    .action((options) => {
      parsedOptions = normalizeReportOptions(options);
    });

  program.parse(args, { from: "user" });

  if (!parsedOptions) {
    throw new Error("Missing command. Use: zendesk-exporter report --help");
  }

  return {
    command: "report",
    options: parsedOptions,
  };
}

export function resolveReportConfig(
  env: EnvSource,
  options: ReportCliOptions
): ReportExportConfig {
  const subdomain = env.ZENDESK_SUBDOMAIN;
  const email = env.ZENDESK_EMAIL;
  const apiToken = env.ZENDESK_API_TOKEN;

  if (!subdomain) {
    throw new Error("ZENDESK_SUBDOMAIN is required in .env file");
  }

  if (!email) {
    throw new Error("ZENDESK_EMAIL is required in .env file");
  }

  if (!apiToken) {
    throw new Error("ZENDESK_API_TOKEN is required in .env file");
  }

  if (options.type === "users" && options.format === "json") {
    throw new Error("JSON output is only supported for ticket reports");
  }

  validateDate("from", options.from);
  validateDate("to", options.to);

  return {
    subdomain,
    email,
    apiToken,
    exportMode: "report",
    report: {
      type: options.type,
      format: options.format,
      outputPath: options.output ?? defaultOutputPath(options),
      filters: {
        startDate: options.from,
        endDate: options.to,
        dateField: options.dateField,
      },
    },
  };
}

export function isCliHelpError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "exitCode" in error &&
    (error as { exitCode?: unknown }).exitCode === 0
  );
}

function normalizeReportOptions(options: Record<string, unknown>): ReportCliOptions {
  const type = normalizeChoice(options.type, ["users", "tickets"], "--type");
  const dateField = normalizeChoice(
    options.dateField,
    ["created", "updated"],
    "--date-field"
  );
  const format = normalizeChoice(options.format, ["csv", "json"], "--format");
  const from = requireString(options.from, "--from");
  const to = requireString(options.to, "--to");
  const output =
    options.output === undefined
      ? undefined
      : requireString(options.output, "--output");

  return {
    type,
    from,
    to,
    dateField,
    format,
    output,
  };
}

function normalizeChoice<T extends string>(
  value: unknown,
  choices: readonly T[],
  label: string
): T {
  const normalized = requireString(value, label).trim().toLowerCase();
  if (!choices.includes(normalized as T)) {
    throw new Error(`Invalid ${label}: "${String(value)}"`);
  }
  return normalized as T;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`${label} must be provided`);
  }
  return value.trim();
}

function validateDate(label: string, value: string): void {
  if (Number.isNaN(Date.parse(value))) {
    throw new Error(`Invalid ${label} date: "${value}". Use ISO 8601 format.`);
  }
}

function defaultOutputPath(options: ReportCliOptions): string {
  if (options.type === "users") {
    return "users_report.csv";
  }
  return options.format === "json" ? "tickets_report.json" : "tickets_report.csv";
}
