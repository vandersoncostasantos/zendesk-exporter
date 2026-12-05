import { config } from "dotenv";
import { loadConfig } from "./config/env.ts";
import {
  isCliHelpError,
  parseReportArgs,
  resolveReportConfig,
} from "./cli/args.ts";
import { runExport } from "./services/report-orchestrator.ts";
import { Logger } from "./utils/logger.ts";

async function main() {
  config();
  const logger = new Logger();

  try {
    logger.info("Zendesk Exporter");
    logger.info("=".repeat(50));

    const exportConfig = buildConfigFromArgs(process.argv.slice(2));
    logger.info(`Subdomain: ${exportConfig.subdomain}`);
    logger.info(`Export mode: ${exportConfig.exportMode}`);

    await runExport(exportConfig, logger);

    logger.info("=".repeat(50));
    logger.success(
      `Export completed successfully in ${logger.getElapsedTime()}`
    );

    process.exit(0);
  } catch (error) {
    if (isCliHelpError(error)) {
      process.exit(0);
    }

    logger.error(
      `Export failed: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
    process.exit(1);
  }
}

function buildConfigFromArgs(args: string[]) {
  if (args[0] === "report") {
    const parsed = parseReportArgs(args);
    return resolveReportConfig(process.env, parsed.options);
  }

  return loadConfig();
}

main();
