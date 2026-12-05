import { join } from "path";
import type {
  TicketExportConfig,
  TicketExportFormat,
  TicketFilters,
  UserExportConfig,
  UserExportMode,
} from "../types/zendesk.ts";

export function loadConfig(): UserExportConfig | TicketExportConfig {
  const subdomain = process.env.ZENDESK_SUBDOMAIN;
  const email = process.env.ZENDESK_EMAIL;
  const apiToken = process.env.ZENDESK_API_TOKEN;
  const exportModeEnv = (process.env.EXPORT_MODE || "full").toLowerCase();

  if (!subdomain) {
    throw new Error("ZENDESK_SUBDOMAIN is required in .env file");
  }

  if (!email) {
    throw new Error("ZENDESK_EMAIL is required in .env file");
  }

  if (!apiToken) {
    throw new Error("ZENDESK_API_TOKEN is required in .env file");
  }

  if (exportModeEnv === "tickets") {
    return buildTicketConfig({ subdomain, email, apiToken });
  }

  const userMode = validateUserExportMode(exportModeEnv);
  const outputFile = process.env.OUTPUT_FILE || "users_export.csv";

  return {
    subdomain,
    email,
    apiToken,
    exportMode: userMode,
    outputFile,
  } satisfies UserExportConfig;
}

function validateUserExportMode(mode: string): UserExportMode {
  const validModes: UserExportMode[] = ["full", "compact"];
  const normalizedMode = mode.toLowerCase() as UserExportMode;

  if (!validModes.includes(normalizedMode)) {
    throw new Error(
      `Invalid EXPORT_MODE: "${mode}". Valid options are: full, compact, tickets`
    );
  }

  return normalizedMode;
}

function validateTicketFormat(format: string | undefined): TicketExportFormat {
  if (!format) {
    return "csv";
  }

  const normalized = format.trim().toLowerCase();
  const validFormats: TicketExportFormat[] = ["csv", "json"];

  if (!validFormats.includes(normalized as TicketExportFormat)) {
    throw new Error(
      `Invalid TICKET_EXPORT_FORMAT: "${format}". Valid options are: csv, json`
    );
  }

  return normalized as TicketExportFormat;
}

function buildTicketConfig(base: {
  subdomain: string;
  email: string;
  apiToken: string;
}): TicketExportConfig {
  const format = validateTicketFormat(process.env.TICKET_EXPORT_FORMAT);

  const csvOutputPath =
    format === "csv"
      ? process.env.TICKET_OUTPUT_PATH || "tickets_export.csv"
      : undefined;

  const jsonOutputPath =
    format === "json"
      ? process.env.TICKET_JSON_OUTPUT_PATH || "tickets_export.json"
      : undefined;

  if (format === "csv" && !csvOutputPath) {
    throw new Error(
      "TICKET_OUTPUT_PATH is required when TICKET_EXPORT_FORMAT is set to csv"
    );
  }

  if (format === "json" && !jsonOutputPath) {
    throw new Error(
      "TICKET_JSON_OUTPUT_PATH is required when TICKET_EXPORT_FORMAT is set to json"
    );
  }

  const failureLogDir =
    process.env.TICKET_FAILURE_LOG_DIR?.trim() || "logs/ticket-failures";

  const failureArchiveDir =
    process.env.TICKET_FAILURE_ARCHIVE_DIR?.trim() ||
    join(failureLogDir, "archived");

  const summaryDir =
    process.env.TICKET_SUMMARY_LOG_DIR?.trim() || "logs/ticket-summaries";

  if (!failureLogDir) {
    throw new Error("TICKET_FAILURE_LOG_DIR must be provided");
  }

  if (!summaryDir) {
    throw new Error("TICKET_SUMMARY_LOG_DIR must be provided");
  }

  const filters: TicketFilters = {};
  const startDate = process.env.TICKET_FILTER_START_DATE?.trim();
  const endDate = process.env.TICKET_FILTER_END_DATE?.trim();
  const status = process.env.TICKET_FILTER_STATUS?.trim();

  if (startDate) {
    filters.startDate = startDate;
  }

  if (endDate) {
    filters.endDate = endDate;
  }

  if (status) {
    filters.status = status;
  }

  return {
    ...base,
    exportMode: "tickets",
    ticket: {
      format,
      csvOutputPath,
      jsonOutputPath,
      failureLogDir,
      failureArchiveDir,
      summaryDir,
      filters,
    },
  } satisfies TicketExportConfig;
}
