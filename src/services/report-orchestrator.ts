import type {
  ReportExportConfig,
  TicketExportConfig,
  UserExportConfig,
  ZendeskConfig,
  ZendeskTicket,
  ZendeskUser,
} from "../types/zendesk.ts";
import { ZendeskClient } from "./zendesk-client.ts";
import { OrganizationClient } from "./organization-client.ts";
import { CSVExporter } from "./csv-exporter.ts";
import { JSONExporter } from "./json-exporter.ts";
import { ZendeskTicketClient } from "./ticket-client.ts";
import { ZendeskSearchExportClient } from "./search-export-client.ts";
import { UserLookupClient } from "./user-lookup-client.ts";
import {
  archiveFailureLog,
  loadFailureLog,
  writeFailureLog,
} from "./failure-log.ts";
import { writeSummary } from "./summary-reporter.ts";
import { Logger } from "../utils/logger.ts";

export async function runExport(config: ZendeskConfig, logger: Logger) {
  if (config.exportMode === "tickets") {
    await runTicketExport(config, logger);
    return;
  }

  if (config.exportMode === "report") {
    await runReportExport(config, logger);
    return;
  }

  await runUserExport(config, logger);
}

export async function runUserExport(config: UserExportConfig, logger: Logger) {
  logger.info(`Output file: ${config.outputFile}`);
  logger.info("=".repeat(50));

  const client = new ZendeskClient(
    config.subdomain,
    config.email,
    config.apiToken,
    logger
  );

  const users = await client.fetchAllUsers();
  const exporter = new CSVExporter(logger);

  if (config.exportMode === "compact") {
    const organizationIds = users
      .map((user) => user.organization_id)
      .filter((id): id is number => id !== null && id !== undefined);

    logger.info("=".repeat(50));

    if (organizationIds.length > 0) {
      const orgClient = new OrganizationClient(
        config.subdomain,
        config.email,
        config.apiToken,
        logger
      );

      const organizationNames = await orgClient.fetchOrganizationsByIds(
        organizationIds
      );

      logger.info("=".repeat(50));
      await exporter.exportCompactToCSV(
        users,
        organizationNames,
        config.outputFile
      );
    } else {
      logger.info("No organizations found for users");
      logger.info("=".repeat(50));
      await exporter.exportCompactToCSV(users, new Map(), config.outputFile);
    }
  } else {
    logger.info("=".repeat(50));
    await exporter.exportToCSV(users, config.outputFile);
  }
}

export async function runTicketExport(
  config: TicketExportConfig,
  logger: Logger
) {
  logger.info(`Format: ${config.ticket.format}`);
  if (Object.keys(config.ticket.filters).length > 0) {
    logger.info(`Filters: ${JSON.stringify(config.ticket.filters)}`);
  }
  logger.info(`Failure log directory: ${config.ticket.failureLogDir}`);
  logger.info(`Summary directory: ${config.ticket.summaryDir}`);
  logger.info("=".repeat(50));

  const startedAt = new Date().toISOString();
  const priorFailureLog = loadFailureLog(
    {
      directory: config.ticket.failureLogDir,
      archiveDirectory: config.ticket.failureArchiveDir,
      filters: config.ticket.filters,
      format: config.ticket.format,
    },
    logger
  );

  let resumeCursor: string | null = null;
  if (priorFailureLog) {
    logger.info(
      `Previous failure log found. Resuming from cursor: ${priorFailureLog.log.cursor}`
    );
    resumeCursor = priorFailureLog.log.cursor;
  }

  const ticketClient = new ZendeskTicketClient(
    config.subdomain,
    config.email,
    config.apiToken,
    logger
  );

  const fetchResult = await ticketClient.fetchIncrementalTickets({
    cursor: resumeCursor,
    filters: config.ticket.filters,
  });

  const { tickets, lastCursor, endOfStream } = fetchResult;
  logger.info(`Fetched ${tickets.length} ticket(s)`);

  let outputPath: string;
  let writeResult;

  if (config.ticket.format === "csv") {
    outputPath = config.ticket.csvOutputPath!;
    const csvExporter = new CSVExporter(logger);
    const usersById = await fetchTicketUsers(config, tickets, logger);
    writeResult = await csvExporter.exportTicketsToCSV(tickets, outputPath, {
      usersById,
    });
  } else {
    outputPath = config.ticket.jsonOutputPath!;
    const jsonExporter = new JSONExporter(logger);
    writeResult = await jsonExporter.exportTicketsToJSON(tickets, outputPath);
  }

  const finishedAt = new Date().toISOString();
  const totalTickets = tickets.length;
  const failedCount = writeResult.failedTicketIds.length;
  const successCount = writeResult.writtenCount;

  let failureLogPath: string | undefined;
  let archivedFailureLogPath: string | undefined;

  if (failedCount > 0 || !endOfStream) {
    const failureLogRecord = writeFailureLog(
      {
        directory: config.ticket.failureLogDir,
        archiveDirectory: config.ticket.failureArchiveDir,
        filters: config.ticket.filters,
        format: config.ticket.format,
      },
      {
        cursor: lastCursor,
        ticketIds: writeResult.failedTicketIds,
      },
      logger
    );
    failureLogPath = failureLogRecord.filePath;
  } else if (priorFailureLog && endOfStream) {
    archivedFailureLogPath = archiveFailureLog(
      {
        fileName: priorFailureLog.fileName,
        filePath: priorFailureLog.filePath,
        log: priorFailureLog.log,
      },
      {
        directory: config.ticket.failureLogDir,
        archiveDirectory: config.ticket.failureArchiveDir,
        filters: config.ticket.filters,
        format: config.ticket.format,
      },
      logger
    );
  }

  const summaryRecord = writeSummary(
    {
      directory: config.ticket.summaryDir,
      filters: config.ticket.filters,
      format: config.ticket.format,
    },
    {
      startedAt,
      finishedAt,
      outputPath,
      failureLogPath,
      archivedFailureLogPath,
      totals: {
        requested: totalTickets,
        succeeded: successCount,
        failed: failedCount,
      },
    },
    logger
  );

  logger.info("=".repeat(50));
  logger.info(`Summary:`);
  logger.progress(`Total: ${totalTickets}`);
  logger.progress(`Successful: ${successCount}`);
  logger.progress(`Failed: ${failedCount}`);
  logger.progress(`End of stream: ${endOfStream}`);
  logger.progress(`Output: ${outputPath}`);
  if (failureLogPath) {
    logger.progress(`Failure log: ${failureLogPath}`);
  }
  if (archivedFailureLogPath) {
    logger.progress(`Archived failure log: ${archivedFailureLogPath}`);
  }
  logger.progress(`Summary: ${summaryRecord.filePath}`);
}

export async function runReportExport(
  config: ReportExportConfig,
  logger: Logger
) {
  logger.info(`Report type: ${config.report.type}`);
  logger.info(`Format: ${config.report.format}`);
  logger.info(`Output file: ${config.report.outputPath}`);
  logger.info(`Filters: ${JSON.stringify(config.report.filters)}`);
  logger.info("=".repeat(50));

  const client = new ZendeskSearchExportClient(
    config.subdomain,
    config.email,
    config.apiToken,
    logger
  );

  const results = await client.fetchReportResults({
    type: config.report.type,
    filters: config.report.filters,
  });

  if (config.report.type === "users") {
    const exporter = new CSVExporter(logger);
    await exporter.exportToCSV(results as ZendeskUser[], config.report.outputPath);
    return;
  }

  const tickets = results as ZendeskTicket[];
  if (config.report.format === "json") {
    const exporter = new JSONExporter(logger);
    await exporter.exportTicketsToJSON(tickets, config.report.outputPath);
  } else {
    const exporter = new CSVExporter(logger);
    const usersById = await fetchTicketUsers(config, tickets, logger);
    await exporter.exportTicketsToCSV(tickets, config.report.outputPath, {
      usersById,
    });
  }
}

async function fetchTicketUsers(
  config: Pick<TicketExportConfig | ReportExportConfig, "subdomain" | "email" | "apiToken">,
  tickets: ZendeskTicket[],
  logger: Logger
): Promise<Awaited<ReturnType<UserLookupClient["fetchUsersByIds"]>>> {
  const userIds = tickets.flatMap((ticket) =>
    [ticket.requester_id, ticket.assignee_id].filter(
      (id): id is number => id !== null && id !== undefined
    )
  );

  const client = new UserLookupClient(
    config.subdomain,
    config.email,
    config.apiToken,
    logger
  );

  return client.fetchUsersByIds(userIds);
}
