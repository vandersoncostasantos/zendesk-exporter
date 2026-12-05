import { mkdirSync, writeFileSync } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import type {
  ExecutionSummary,
  TicketExportFormat,
  TicketFilters,
} from "../types/zendesk.ts";
import { Logger } from "../utils/logger.ts";

export interface SummaryContext {
  directory: string;
  filters: TicketFilters;
  format: TicketExportFormat;
}

export interface SummaryPayload {
  startedAt: string;
  finishedAt: string;
  outputPath: string;
  totals: ExecutionSummary["totals"];
  failureLogPath?: string;
  archivedFailureLogPath?: string;
}

export interface SummaryRecord {
  filePath: string;
  fileName: string;
  summary: ExecutionSummary;
}

export function writeSummary(
  context: SummaryContext,
  payload: SummaryPayload,
  logger: Logger
): SummaryRecord {
  ensureDirectory(context.directory);

  const timestamp = payload.finishedAt.replace(/[:.]/g, "-");
  const uuid = randomUUID();
  const fileName = `${buildSummaryPrefix(
    context.format,
    context.filters
  )}-${timestamp}-${uuid}.json`;
  const filePath = join(context.directory, fileName);

  const summary: ExecutionSummary = {
    version: 1,
    uuid,
    mode: "tickets",
    format: context.format,
    startedAt: payload.startedAt,
    finishedAt: payload.finishedAt,
    filters: context.filters,
    outputPath: payload.outputPath,
    failureLogPath: payload.failureLogPath,
    archivedFailureLogPath: payload.archivedFailureLogPath,
    totals: payload.totals,
  };

  writeFileSync(filePath, JSON.stringify(summary, null, 2));
  logger.info(`Summary written to ${filePath}`);

  return { filePath, fileName, summary };
}

function buildSummaryPrefix(
  format: TicketExportFormat,
  filters: TicketFilters
): string {
  const parts = [
    filters.startDate ?? "none",
    filters.endDate ?? "current",
    filters.status ?? "all",
  ];

  const signature = parts
    .map((part) =>
      part
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "-")
    )
    .join("--");

  return `tickets-summary-${format}-${signature}`;
}

function ensureDirectory(dir: string): void {
  mkdirSync(dir, { recursive: true });
}
