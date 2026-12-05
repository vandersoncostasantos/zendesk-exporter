import { mkdirSync, writeFileSync } from "fs";
import type {
  TicketJSONRecord,
  TicketWriteResult,
  ZendeskTicket,
} from "../types/zendesk.ts";
import { Logger } from "../utils/logger.ts";
import { dirname } from "path";

export class JSONExporter {
  constructor(private readonly logger: Logger) {}

  async exportTicketsToJSON(
    tickets: ZendeskTicket[],
    outputFile: string
  ): Promise<TicketWriteResult> {
    this.logger.info(
      `Exporting ${tickets.length} ticket(s) to JSON (ticket mode)...`
    );

    const failedTicketIds: number[] = [];
    const records: TicketJSONRecord[] = [];

    tickets.forEach((ticket) => {
      try {
        records.push(this.flattenTicket(ticket));
      } catch (error) {
        failedTicketIds.push(ticket.id);
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Failed to serialize ticket ${ticket.id} for JSON export: ${message}`
        );
      }
    });

    try {
      this.ensureDirectory(outputFile);
      writeFileSync(outputFile, JSON.stringify(records, null, 2), {
        encoding: "utf-8",
      });
      this.logger.success(
        `Successfully exported ${records.length} ticket(s) to ${outputFile}`
      );
    } catch (error) {
      throw error instanceof Error
        ? error
        : new Error(`Failed to write JSON export: ${String(error)}`);
    }

    return {
      writtenCount: records.length,
      failedTicketIds,
    };
  }

  private flattenTicket(ticket: ZendeskTicket): TicketJSONRecord {
    return {
      id: ticket.id,
      subject: ticket.subject ?? null,
      status: ticket.status ?? "",
      priority: ticket.priority ?? null,
      type: ticket.type ?? null,
      description: ticket.description ?? null,
      requester_id: ticket.requester_id ?? null,
      submitter_id: ticket.submitter_id ?? null,
      assignee_id: ticket.assignee_id ?? null,
      organization_id: ticket.organization_id ?? null,
      group_id: ticket.group_id ?? null,
      brand_id: ticket.brand_id ?? null,
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      due_at: ticket.due_at ?? null,
      tags: ticket.tags,
      satisfaction_rating: ticket.satisfaction_rating
        ? {
            score: ticket.satisfaction_rating.score ?? null,
            comment: ticket.satisfaction_rating.comment ?? null,
          }
        : null,
      custom_fields: ticket.custom_fields ?? [],
      url: ticket.url,
    };
  }

  private ensureDirectory(filePath: string): void {
    const folder = dirname(filePath);
    if (!folder || folder === "." || folder === "") {
      return;
    }
    mkdirSync(folder, { recursive: true });
  }
}
