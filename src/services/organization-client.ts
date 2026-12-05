import type {
  ZendeskOrganization,
  ZendeskOrganizationsResponse,
} from "../types/zendesk.ts";
import { createAuthHeader } from "../utils/auth.ts";
import { Logger } from "../utils/logger.ts";

export class OrganizationClient {
  private subdomain: string;
  private authHeader: string;
  private logger: Logger;
  private baseUrl: string;

  constructor(
    subdomain: string,
    email: string,
    apiToken: string,
    logger: Logger
  ) {
    this.subdomain = subdomain;
    this.authHeader = createAuthHeader(email, apiToken);
    this.logger = logger;
    this.baseUrl = `https://${subdomain}.zendesk.com/api/v2`;
  }

  /**
   * Fetches organization names for the given organization IDs
   * @param organizationIds Array of unique organization IDs
   * @returns Map of organization_id -> organization_name
   */
  async fetchOrganizationsByIds(
    organizationIds: number[]
  ): Promise<Map<number, string>> {
    const orgMap = new Map<number, string>();

    if (organizationIds.length === 0) {
      return orgMap;
    }

    // Remove duplicates and filter out nulls
    const uniqueIds = [
      ...new Set(
        organizationIds.filter((id) => id !== null && id !== undefined)
      ),
    ];

    if (uniqueIds.length === 0) {
      return orgMap;
    }

    this.logger.info(`Fetching ${uniqueIds.length} organization(s)...`);

    // Batch requests (max 100 IDs per request per Zendesk API limits)
    const batchSize = 100;
    const batches: number[][] = [];

    for (let i = 0; i < uniqueIds.length; i += batchSize) {
      batches.push(uniqueIds.slice(i, i + batchSize));
    }

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const idsParam = batch.join(",");
      const url = `${this.baseUrl}/organizations/show_many.json?ids=${idsParam}`;

      try {
        const response = await this.fetchWithRetry(url);
        const data = (await response.json()) as ZendeskOrganizationsResponse;

        data.organizations.forEach((org) => {
          orgMap.set(org.id, org.name);
        });

        this.logger.progress(
          `Batch ${i + 1}/${batches.length}: ${
            data.organizations.length
          } organization(s) fetched (Total: ${orgMap.size})`
        );

        // Rate limiting: wait between batches
        if (i < batches.length - 1) {
          await this.sleep(100);
        }
      } catch (error) {
        this.logger.warn(
          `Failed to fetch organization batch ${i + 1}: ${
            error instanceof Error ? error.message : "Unknown error"
          }`
        );
        // Continue with other batches even if one fails
      }
    }

    this.logger.info(`Successfully fetched ${orgMap.size} organization(s)`);
    return orgMap;
  }

  private async fetchWithRetry(url: string, maxRetries = 3): Promise<Response> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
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
          this.logger.warn(`Rate limit hit. Waiting ${retryAfter} seconds...`);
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
            "Insufficient permissions. Please check your API token has the required permissions."
          );
        }

        if (response.status === 404) {
          throw new Error(
            `Invalid subdomain or endpoint not found. Please check your ZENDESK_SUBDOMAIN (${this.subdomain}).`
          );
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`HTTP ${response.status}: ${errorText}`);
        }

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        if (attempt < maxRetries - 1 && this.isRetryableError(lastError)) {
          const waitTime = Math.pow(2, attempt) * 1000;
          this.logger.warn(
            `Request failed, retrying in ${waitTime / 1000}s... (Attempt ${
              attempt + 1
            }/${maxRetries})`
          );
          await this.sleep(waitTime);
        } else if (!this.isRetryableError(lastError)) {
          throw lastError;
        }
      }
    }

    throw lastError || new Error("Failed to fetch data after retries");
  }

  private isRetryableError(error: Error): boolean {
    const nonRetryableMessages = [
      "Invalid credentials",
      "Insufficient permissions",
      "Invalid subdomain",
    ];

    return !nonRetryableMessages.some((msg) => error.message.includes(msg));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
