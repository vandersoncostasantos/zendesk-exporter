import type {
  TicketFilters,
  ZendeskIncrementalTicketsResponse,
  ZendeskTicket,
  ZendeskTicketsResponse,
} from "../types/zendesk.ts";
import { createAuthHeader } from "../utils/auth.ts";
import { Logger } from "../utils/logger.ts";
import { assertSameOriginUrl } from "../utils/url.ts";

interface FetchTicketsOptions {
  cursor?: string | null;
  filters: TicketFilters;
}

interface FetchTicketsResult {
  tickets: ZendeskTicket[];
  lastCursor: string | null;
  endOfStream: boolean;
}

export class ZendeskTicketClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly logger: Logger;

  constructor(
    private readonly subdomain: string,
    email: string,
    apiToken: string,
    logger: Logger
  ) {
    this.baseUrl = `https://${subdomain}.zendesk.com/api/v2`;
    this.authHeader = createAuthHeader(email, apiToken);
    this.logger = logger;
  }

  async fetchIncrementalTickets(
    options: FetchTicketsOptions
  ): Promise<FetchTicketsResult> {
    const { cursor = null, filters } = options;
    const statusFilter = filters.status?.toLowerCase();
    const hasStatusFilter = Boolean(statusFilter);

    const startEpoch = this.resolveStartEpoch(filters.startDate);
    const endEpoch = filters.endDate
      ? this.parseDateToEpoch(filters.endDate, "TICKET_FILTER_END_DATE")
      : undefined;

    let nextUrl: string | null = cursor
      ? `${
          this.baseUrl
        }/incremental/tickets/cursor.json?cursor=${encodeURIComponent(cursor)}`
      : `${this.baseUrl}/incremental/tickets/cursor.json?start_time=${startEpoch}`;

    const tickets: ZendeskTicket[] = [];
    let lastCursor: string | null = cursor ?? null;
    let page = 0;
    let endOfStream = false;

    this.logger.info("Fetching tickets from Zendesk (incremental export)...");

    while (nextUrl) {
      page += 1;

      const response = await this.fetchWithRetry(nextUrl);
      const data = (await response.json()) as ZendeskIncrementalTicketsResponse;

      if (data.after_cursor) {
        lastCursor = data.after_cursor;
      }

      // The stream is ordered by generated_timestamp, so once the last ticket
      // on a page is past the end date no later page can match the filter.
      const lastGeneratedTimestamp =
        data.tickets[data.tickets.length - 1]?.generated_timestamp;

      let pageTickets = data.tickets;

      if (hasStatusFilter) {
        pageTickets = pageTickets.filter(
          (ticket) => ticket.status?.toLowerCase() === statusFilter
        );
      }

      if (endEpoch !== undefined) {
        const endMs = endEpoch * 1000;
        pageTickets = pageTickets.filter((ticket) => {
          const updatedMs = Date.parse(ticket.updated_at || ticket.created_at);
          if (Number.isNaN(updatedMs)) {
            return false;
          }
          return updatedMs <= endMs;
        });
      }

      tickets.push(...pageTickets);

      this.logger.progress(
        `Page ${page}: ${pageTickets.length} ticket(s) fetched (Total: ${tickets.length})`
      );

      if (
        endEpoch !== undefined &&
        lastGeneratedTimestamp !== undefined &&
        lastGeneratedTimestamp > endEpoch
      ) {
        endOfStream = true;
        break;
      }

      if (data.end_of_stream) {
        endOfStream = true;
        break;
      }

      nextUrl = data.after_url;

      if (nextUrl) {
        await this.sleep(100);
      }
    }

    return { tickets, lastCursor, endOfStream };
  }

  async fetchTicketsByIds(ids: number[]): Promise<ZendeskTicket[]> {
    if (ids.length === 0) {
      return [];
    }

    const uniqueIds = [...new Set(ids)].filter((id) => Number.isFinite(id));
    const batches: number[][] = [];
    const batchSize = 100;

    for (let index = 0; index < uniqueIds.length; index += batchSize) {
      batches.push(uniqueIds.slice(index, index + batchSize));
    }

    const results: ZendeskTicket[] = [];

    for (let index = 0; index < batches.length; index += 1) {
      const batch = batches[index];
      const url = `${this.baseUrl}/tickets/show_many.json?ids=${batch.join(
        ","
      )}`;
      const response = await this.fetchWithRetry(url);
      const data = (await response.json()) as ZendeskTicketsResponse;

      if (!Array.isArray(data.tickets)) {
        this.logger.warn(
          `Unexpected response format when fetching ticket batch ${index + 1}`
        );
      } else {
        results.push(...data.tickets);
      }

      this.logger.progress(
        `Batch ${index + 1}/${batches.length}: ${
          batch.length
        } ticket id(s) fetched`
      );

      if (index < batches.length - 1) {
        await this.sleep(100);
      }
    }

    return results;
  }

  private async fetchWithRetry(url: string, maxRetries = 3): Promise<Response> {
    assertSameOriginUrl(url, this.baseUrl);
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt += 1) {
      try {
        const response = await fetch(url, {
          headers: {
            Authorization: this.authHeader,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        });

        if (response.status === 429) {
          const retryAfter = parseInt(
            response.headers.get("Retry-After") || "60",
            10
          );
          this.logger.warn(
            `Tickets: rate limit encountered. Waiting ${retryAfter} seconds...`
          );
          await this.sleep(retryAfter * 1000);
          continue;
        }

        if (response.status === 401) {
          throw new Error(
            "Invalid credentials. Please check your email and API token."
          );
        }

        if (response.status === 403) {
          throw new Error(
            "Insufficient permissions. Please ensure the API token can access tickets."
          );
        }

        if (response.status === 404) {
          throw new Error(
            `Invalid subdomain or endpoint not found for tickets. Check ZENDESK_SUBDOMAIN (${this.subdomain}).`
          );
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorText}`);
        }

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < maxRetries - 1 && this.isRetryable(lastError)) {
          const waitTime = Math.pow(2, attempt) * 1000;
          this.logger.warn(
            `Ticket request failed, retrying in ${
              waitTime / 1000
            }s... (Attempt ${attempt + 1}/${maxRetries})`
          );
          await this.sleep(waitTime);
        } else if (!this.isRetryable(lastError)) {
          throw lastError;
        }
      }
    }

    throw lastError || new Error("Failed to fetch tickets after retries");
  }

  private isRetryable(error: Error): boolean {
    const nonRetryableMessages = [
      "Invalid credentials",
      "Insufficient permissions",
      "Invalid subdomain",
      "Refusing to send credentials",
    ];

    return !nonRetryableMessages.some((message) =>
      error.message.includes(message)
    );
  }

  private resolveStartEpoch(startDate?: string): number {
    if (!startDate) {
      const thirtyDaysAgo = Date.now() - 1000 * 60 * 60 * 24 * 30;
      return Math.floor(thirtyDaysAgo / 1000);
    }

    return this.parseDateToEpoch(startDate, "TICKET_FILTER_START_DATE");
  }

  private parseDateToEpoch(date: string, label: string): number {
    const parsed = Date.parse(date);
    if (Number.isNaN(parsed)) {
      throw new Error(`Invalid ${label}: "${date}". Use ISO 8601 format.`);
    }
    const epochSeconds = Math.floor(parsed / 1000);
    const nowSeconds = Math.floor(Date.now() / 1000) - 60;
    return Math.min(epochSeconds, nowSeconds);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
