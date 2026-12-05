import {
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import type {
  TicketExportFormat,
  TicketFailureLog,
  TicketFilters,
} from "../types/zendesk.ts";
import { Logger } from "../utils/logger.ts";

export interface FailureLogContext {
  directory: string;
  archiveDirectory: string;
  filters: TicketFilters;
  format: TicketExportFormat;
}

export interface FailureLogPayload {
  cursor: string | null;
  ticketIds: number[];
  executionSummaryId?: string;
}

export interface FailureLogRecord {
  filePath: string;
  fileName: string;
  log: TicketFailureLog;
}

export function loadFailureLog(
  context: FailureLogContext,
  logger: Logger
): FailureLogRecord | null {
  try {
    ensureDirectory(context.directory);
  } catch (error) {
    logger.warn(
      `Unable to ensure failure log directory "${context.directory}": ${String(
        error
      )}`
    );
    return null;
  }

  const signature = buildFilterSignature(context.filters);
  const files = safeReadDir(context.directory);
  const matchingFiles = files.filter((file) =>
    file.startsWith(buildFilePrefix(context.format, signature))
  );

  if (matchingFiles.length === 0) {
    return null;
  }

  const sorted = matchingFiles.sort((a, b) => b.localeCompare(a));
  const latest = sorted[0]!;
  const filePath = join(context.directory, latest);

  try {
    const raw = readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw) as TicketFailureLog;
    return { filePath, fileName: latest, log: parsed };
  } catch (error) {
    logger.warn(
      `Failed to read failure log "${filePath}": ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    return null;
  }
}

export function writeFailureLog(
  context: FailureLogContext,
  payload: FailureLogPayload,
  logger: Logger
): FailureLogRecord {
  ensureDirectory(context.directory);

  const signature = buildFilterSignature(context.filters);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const uuid = randomUUID();
  const fileName = `${buildFilePrefix(
    context.format,
    signature
  )}-${timestamp}-${uuid}.json`;
  const filePath = join(context.directory, fileName);
  const nowIso = new Date().toISOString();

  const log: TicketFailureLog = {
    version: 1,
    uuid,
    createdAt: nowIso,
    updatedAt: nowIso,
    filters: context.filters,
    format: context.format,
    cursor: payload.cursor,
    ticketIds: payload.ticketIds,
    executionSummaryId: payload.executionSummaryId,
  };

  writeFileSync(filePath, JSON.stringify(log, null, 2));
  logger.info(`Failure log saved to ${filePath}`);

  return { fileName, filePath, log };
}

export function archiveFailureLog(
  record: FailureLogRecord,
  context: FailureLogContext,
  logger: Logger
): string {
  ensureDirectory(context.archiveDirectory);

  const archivePath = join(context.archiveDirectory, record.fileName);

  try {
    renameSync(record.filePath, archivePath);
    logger.info(`Archived failure log to ${archivePath}`);
    return archivePath;
  } catch (error) {
    logger.warn(
      `Failed to archive failure log "${record.filePath}": ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    return record.filePath;
  }
}

function buildFilterSignature(filters: TicketFilters): string {
  const parts = [
    filters.startDate ?? "none",
    filters.endDate ?? "current",
    filters.status ?? "all",
  ];

  return parts
    .map((part) =>
      part
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "-")
    )
    .join("--");
}

function buildFilePrefix(
  format: TicketExportFormat,
  signature: string
): string {
  return `tickets-failure-${format}-${signature}`;
}

function ensureDirectory(pathToCreate: string): void {
  mkdirSync(pathToCreate, { recursive: true });
}

function safeReadDir(pathToRead: string): string[] {
  try {
    return readdirSync(pathToRead);
  } catch (error) {
    return [];
  }
}
