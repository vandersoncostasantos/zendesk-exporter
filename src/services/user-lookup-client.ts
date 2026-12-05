import type { ZendeskUser } from "../types/zendesk.ts";
import { createAuthHeader } from "../utils/auth.ts";
import { Logger } from "../utils/logger.ts";

interface ZendeskShowManyUsersResponse {
  users: ZendeskUser[];
}

export interface UserLookupRecord {
  name: string;
  email: string;
}

export class UserLookupClient {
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

  async fetchUsersByIds(
    userIds: number[]
  ): Promise<Map<number, UserLookupRecord>> {
    const usersById = new Map<number, UserLookupRecord>();
    const uniqueIds = [...new Set(userIds)].filter((id) => Number.isFinite(id));

    if (uniqueIds.length === 0) {
      return usersById;
    }

    this.logger.info(`Fetching ${uniqueIds.length} user record(s)...`);

    const batches = this.chunk(uniqueIds, 100);

    for (let index = 0; index < batches.length; index += 1) {
      const batch = batches[index];
      const url = `${this.baseUrl}/users/show_many.json?ids=${batch.join(",")}`;

      try {
        const response = await this.fetchWithRetry(url);
        const data = (await response.json()) as ZendeskShowManyUsersResponse;
        const users = Array.isArray(data.users) ? data.users : [];

        users.forEach((user) => {
          usersById.set(user.id, {
            name: user.name,
            email: user.email ?? "",
          });
        });

        this.logger.progress(
          `Batch ${index + 1}/${batches.length}: ${
            users.length
          } user record(s) fetched (Total: ${usersById.size})`
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Unknown error";
        this.logger.warn(
          `Failed to fetch user batch ${index + 1}: ${message}`
        );
      }

      if (index < batches.length - 1) {
        await this.sleep(100);
      }
    }

    this.logger.info(`Successfully fetched ${usersById.size} user record(s)`);
    return usersById;
  }

  private chunk(ids: number[], size: number): number[][] {
    const chunks: number[][] = [];
    for (let index = 0; index < ids.length; index += size) {
      chunks.push(ids.slice(index, index + size));
    }
    return chunks;
  }

  private async fetchWithRetry(url: string, maxRetries = 3): Promise<Response> {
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

    throw lastError || new Error("Failed to fetch users after retries");
  }

  private isRetryableError(error: Error): boolean {
    const nonRetryableMessages = [
      "Invalid credentials",
      "Insufficient permissions",
      "Invalid subdomain",
    ];

    return !nonRetryableMessages.some((message) =>
      error.message.includes(message)
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
