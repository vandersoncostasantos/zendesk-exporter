import { mkdirSync, writeFileSync } from "fs";
import { format } from "@fast-csv/format";
import { dirname } from "path";
import type {
  CompactUserExport,
  TicketCSVRow,
  TicketWriteResult,
  ZendeskTicket,
  ZendeskUser,
} from "../types/zendesk.ts";
import type { UserLookupRecord } from "./user-lookup-client.ts";
import { Logger } from "../utils/logger.ts";

const CSV_FORMULA_PREFIX = /^[\t\r\n]*[=+\-@]/;

function sanitizeCsvCell(value: unknown): unknown {
  if (typeof value === "string" && CSV_FORMULA_PREFIX.test(value)) {
    return `'${value}`;
  }
  return value;
}

function sanitizeCsvRow<T extends object>(row: T): T {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    sanitized[key] = sanitizeCsvCell(value);
  }
  return sanitized as T;
}

interface TicketCSVExportOptions {
  usersById?: Map<number, UserLookupRecord>;
}

export class CSVExporter {
  private logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger;
  }

  async exportTicketsToCSV(
    tickets: ZendeskTicket[],
    outputFile: string,
    options: TicketCSVExportOptions = {}
  ): Promise<TicketWriteResult> {
    this.logger.info(
      `Exporting ${tickets.length} ticket(s) to CSV (ticket mode)...`
    );

    const csvStream = format({ headers: true, writeBOM: true });
    const rows: string[] = [];
    const failedTicketIds: number[] = [];

    csvStream.on("data", (row: string) => rows.push(row));

    return new Promise((resolve, reject) => {
      csvStream.on("end", () => {
        try {
          this.ensureDirectory(outputFile);
          writeFileSync(outputFile, rows.join(""));
          this.logger.success(
            `Successfully exported ${
              tickets.length - failedTicketIds.length
            } ticket(s) to ${outputFile}`
          );
          resolve({
            writtenCount: tickets.length - failedTicketIds.length,
            failedTicketIds,
          });
        } catch (error) {
          reject(error);
        }
      });

      csvStream.on("error", reject);

      tickets.forEach((ticket) => {
        try {
          csvStream.write(
            sanitizeCsvRow(this.flattenTicket(ticket, options.usersById))
          );
        } catch (error) {
          failedTicketIds.push(ticket.id);
          const message =
            error instanceof Error ? error.message : String(error ?? "");
          this.logger.warn(
            `Failed to serialize ticket ${ticket.id} for CSV export: ${message}`
          );
        }
      });

      csvStream.end();
    });
  }

  async exportToCSV(users: ZendeskUser[], outputFile: string): Promise<void> {
    this.logger.info(`Exporting ${users.length} users to CSV (full mode)...`);

    const csvStream = format({ headers: true, writeBOM: true });
    const rows: string[] = [];

    csvStream.on("data", (row: string) => rows.push(row));

    return new Promise((resolve, reject) => {
      csvStream.on("end", () => {
        try {
          this.ensureDirectory(outputFile);
          writeFileSync(outputFile, rows.join(""));
          this.logger.success(
            `Successfully exported ${users.length} users to ${outputFile}`
          );
          resolve();
        } catch (error) {
          reject(error);
        }
      });

      csvStream.on("error", reject);

      users.forEach((user) => {
        csvStream.write(sanitizeCsvRow(this.flattenUser(user)));
      });

      csvStream.end();
    });
  }

  async exportCompactToCSV(
    users: ZendeskUser[],
    organizationNames: Map<number, string>,
    outputFile: string
  ): Promise<void> {
    this.logger.info(
      `Exporting ${users.length} users to CSV (compact mode)...`
    );

    const csvStream = format({ headers: true, writeBOM: true });
    const rows: string[] = [];

    csvStream.on("data", (row: string) => rows.push(row));

    return new Promise((resolve, reject) => {
      csvStream.on("end", () => {
        try {
          this.ensureDirectory(outputFile);
          writeFileSync(outputFile, rows.join(""));
          this.logger.success(
            `Successfully exported ${users.length} users to ${outputFile}`
          );
          resolve();
        } catch (error) {
          reject(error);
        }
      });

      csvStream.on("error", reject);

      users.forEach((user) => {
        csvStream.write(
          sanitizeCsvRow(this.flattenCompactUser(user, organizationNames))
        );
      });

      csvStream.end();
    });
  }

  private flattenCompactUser(
    user: ZendeskUser,
    organizationNames: Map<number, string>
  ): CompactUserExport {
    const organizationId = user.organization_id || null;
    const organizationName = organizationId
      ? organizationNames.get(organizationId) || ""
      : "";

    return {
      id: user.id,
      name: user.name,
      email: user.email || "",
      role: user.role,
      active: user.active,
      verified: user.verified,
      suspended: user.suspended,
      organization_id: organizationId !== null ? String(organizationId) : "",
      organization_name: organizationName,
      created_at: user.created_at,
      last_login_at: user.last_login_at || "",
    };
  }

  private flattenUser(user: ZendeskUser): Record<string, any> {
    return {
      id: user.id,
      name: user.name,
      email: user.email || "",
      role: user.role,
      active: user.active,
      verified: user.verified,
      suspended: user.suspended,
      chat_only: user.chat_only,
      organization_id: user.organization_id || "",
      default_group_id: user.default_group_id || "",
      locale: user.locale,
      locale_id: user.locale_id,
      time_zone: user.time_zone,
      phone: user.phone || "",
      shared_phone_number: user.shared_phone_number || "",
      external_id: user.external_id || "",
      alias: user.alias || "",
      custom_role_id: user.custom_role_id || "",
      moderator: user.moderator,
      shared: user.shared,
      shared_agent: user.shared_agent,
      restricted_agent: user.restricted_agent,
      only_private_comments: user.only_private_comments,
      ticket_restriction: user.ticket_restriction || "",
      two_factor_auth_enabled: user.two_factor_auth_enabled ?? "",
      details: user.details || "",
      notes: user.notes || "",
      signature: user.signature || "",
      tags: user.tags.join(";"),
      photo_url: user.photo?.content_url || "",
      url: user.url,
      created_at: user.created_at,
      updated_at: user.updated_at,
      last_login_at: user.last_login_at || "",
      user_fields: JSON.stringify(user.user_fields),
      report_csv: user.report_csv,
    };
  }

  private flattenTicket(
    ticket: ZendeskTicket,
    usersById = new Map<number, UserLookupRecord>()
  ): TicketCSVRow {
    return {
      id: ticket.id,
      subject: ticket.subject ?? "",
      status: ticket.status ?? "",
      priority: ticket.priority ?? "",
      type: ticket.type ?? "",
      request_id: this.stringifyNullable(ticket.requester_id),
      request_name: this.resolveUserField(ticket.requester_id, usersById, "name"),
      request_email: this.resolveUserField(
        ticket.requester_id,
        usersById,
        "email"
      ),
      assignee_id: this.stringifyNullable(ticket.assignee_id),
      assignee_name: this.resolveUserField(ticket.assignee_id, usersById, "name"),
      assignee_email: this.resolveUserField(
        ticket.assignee_id,
        usersById,
        "email"
      ),
      created_at: ticket.created_at,
      updated_at: ticket.updated_at,
      tags: (ticket.tags ?? []).join(" | "),
      custom_fields: this.formatCustomFields(ticket.custom_fields ?? []),
      url: ticket.url,
    };
  }

  private resolveUserField(
    userId: number | null | undefined,
    usersById: Map<number, UserLookupRecord>,
    field: keyof UserLookupRecord
  ): string {
    if (userId === null || userId === undefined) {
      return "";
    }
    return usersById.get(userId)?.[field] ?? "";
  }

  private formatCustomFields(
    customFields: Array<{ id: number; value: unknown }>
  ): string {
    return customFields
      .map(({ id, value }) => `${id}=${this.stringifyCustomFieldValue(value)}`)
      .join(" | ");
  }

  private stringifyCustomFieldValue(value: unknown): string {
    if (value === null || value === undefined) {
      return "";
    }

    if (typeof value === "string") {
      return value;
    }

    if (typeof value === "number" || typeof value === "boolean") {
      return String(value);
    }

    return JSON.stringify(value);
  }

  private stringifyNullable(value: number | string | null | undefined): string {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value);
  }

  private ensureDirectory(filePath: string): void {
    const folder = dirname(filePath);
    if (!folder || folder === "." || folder === "") {
      return;
    }

    mkdirSync(folder, { recursive: true });
  }
}
