import type {
  ReportFilters,
  ReportType,
  ZendeskTicket,
  ZendeskUser,
} from "../types/zendesk.ts";
import { createAuthHeader } from "../utils/auth.ts";
import { Logger } from "../utils/logger.ts";
import { assertSameOriginUrl } from "../utils/url.ts";

type SearchExportResult = ZendeskUser | ZendeskTicket;

interface FetchReportOptions {
  type: ReportType;
  filters: ReportFilters;
}

interface SearchExportResponse {
  results: SearchExportResult[];
  links?: {
    next: string | null;
    prev: string | null;
  };
  meta?: {
    has_more: boolean;
    after_cursor?: string | null;
    before_cursor?: string | null;
  };
}

export class ZendeskSearchExportClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;

  constructor(
    private readonly subdomain: string,
    email: string,
    apiToken: string,
    private readonly logger: Logger
  ) {
    this.baseUrl = `https://${subdomain}.zendesk.com/api/v2`;
    this.authHeader = createAuthHeader(email, apiToken);
  }

  async fetchReportResults(
    options: FetchReportOptions
  ): Promise<SearchExportResult[]> {
    const results: SearchExportResult[] = [];
    let nextUrl: string | null = this.buildInitialUrl(options);
    let page = 0;

    this.logger.info("Fetching report data from Zendesk Search Export...");

    while (nextUrl) {
      page += 1;
      const response = await this.fetchWithRetry(nextUrl);
      const data = (await response.json()) as SearchExportResponse;
      const pageResults = Array.isArray(data.results) ? data.results : [];

      results.push(...pageResults);
      this.logger.progress(
        `Page ${page}: ${pageResults.length} result(s) fetched (Total: ${results.length})`
      );

      if (!data.meta?.has_more || !data.links?.next) {
        break;
      }

      nextUrl = data.links.next;
      await this.sleep(100);
    }

    return results;
  }

  private buildInitialUrl(options: FetchReportOptions): string {
    const url = new URL(`${this.baseUrl}/search/export`);
    url.searchParams.set(
      "filter[type]",
      options.type === "users" ? "user" : "ticket"
    );
    url.searchParams.set("page[size]", "100");
    url.searchParams.set("query", this.buildQuery(options.filters));
    return url.toString();
  }

  private buildQuery(filters: ReportFilters): string {
    return `${filters.dateField}>${filters.startDate} ${filters.dateField}<${filters.endDate}`;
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
            `Search Export: rate limit encountered. Waiting ${retryAfter} seconds...`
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
            "Insufficient permissions. Please ensure the API token can access Search Export."
          );
        }

        if (response.status === 404) {
          throw new Error(
            `Invalid subdomain or Search Export endpoint not found. Check ZENDESK_SUBDOMAIN (${this.subdomain}).`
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
            `Search Export request failed, retrying in ${
              waitTime / 1000
            }s... (Attempt ${attempt + 1}/${maxRetries})`
          );
          await this.sleep(waitTime);
        } else if (!this.isRetryable(lastError)) {
          throw lastError;
        }
      }
    }

    throw lastError || new Error("Failed to fetch Search Export data");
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

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
