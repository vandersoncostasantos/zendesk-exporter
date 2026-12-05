import type { ZendeskUser, ZendeskUsersResponse } from '../types/zendesk.ts';
import { createAuthHeader } from '../utils/auth.ts';
import { Logger } from '../utils/logger.ts';
import { assertSameOriginUrl } from '../utils/url.ts';

export class ZendeskClient {
  private subdomain: string;
  private authHeader: string;
  private logger: Logger;
  private baseUrl: string;

  constructor(subdomain: string, email: string, apiToken: string, logger: Logger) {
    this.subdomain = subdomain;
    this.authHeader = createAuthHeader(email, apiToken);
    this.logger = logger;
    this.baseUrl = `https://${subdomain}.zendesk.com/api/v2`;
  }

  async fetchAllUsers(): Promise<ZendeskUser[]> {
    const users: ZendeskUser[] = [];
    let nextUrl: string | null = `${this.baseUrl}/users.json?page[size]=100`;
    let pageCount = 0;

    this.logger.info('Fetching users from Zendesk...');

    while (nextUrl) {
      try {
        const response = await this.fetchWithRetry(nextUrl);
        const data = await response.json() as ZendeskUsersResponse;

        users.push(...data.users);
        pageCount++;

        this.logger.progress(`Page ${pageCount}: ${data.users.length} users fetched (Total: ${users.length})`);

        nextUrl = data.links.next || null;

        if (nextUrl) {
          await this.sleep(100);
        }
      } catch (error) {
        this.logger.error(`Failed to fetch users: ${error instanceof Error ? error.message : 'Unknown error'}`);
        throw error;
      }
    }

    return users;
  }

  private async fetchWithRetry(url: string, maxRetries = 3): Promise<Response> {
    assertSameOriginUrl(url, this.baseUrl);
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          headers: {
            'Authorization': this.authHeader,
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          }
        });

        if (response.status === 429) {
          const retryAfter = parseInt(response.headers.get('Retry-After') || '60', 10);
          this.logger.warn(`Rate limit hit. Waiting ${retryAfter} seconds...`);
          await this.sleep(retryAfter * 1000);
          continue;
        }

        if (response.status === 401) {
          throw new Error('Invalid credentials. Please check your email and API token.');
        }

        if (response.status === 403) {
          throw new Error('Insufficient permissions. Please check your API token has the required permissions.');
        }

        if (response.status === 404) {
          throw new Error(`Invalid subdomain or endpoint not found. Please check your ZENDESK_SUBDOMAIN (${this.subdomain}).`);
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
          this.logger.warn(`Request failed, retrying in ${waitTime / 1000}s... (Attempt ${attempt + 1}/${maxRetries})`);
          await this.sleep(waitTime);
        } else if (!this.isRetryableError(lastError)) {
          throw lastError;
        }
      }
    }

    throw lastError || new Error('Failed to fetch data after retries');
  }

  private isRetryableError(error: Error): boolean {
    const nonRetryableMessages = [
      'Invalid credentials',
      'Insufficient permissions',
      'Invalid subdomain',
      'Refusing to send credentials'
    ];

    return !nonRetryableMessages.some(msg => error.message.includes(msg));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
