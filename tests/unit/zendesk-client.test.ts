import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ZendeskClient } from '../../src/services/zendesk-client.ts';
import { Logger } from '../../src/utils/logger.ts';
import type { ZendeskUsersResponse } from '../../src/types/zendesk.ts';

describe('ZendeskClient', () => {
  let client: ZendeskClient;
  let logger: Logger;

  beforeEach(() => {
    logger = new Logger();
    client = new ZendeskClient('test-subdomain', 'test@example.com', 'test-token', logger);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should create instance with correct configuration', () => {
      expect(client).toBeInstanceOf(ZendeskClient);
    });
  });

  describe('fetchAllUsers', () => {
    it('should fetch users with correct headers', async () => {
      const mockResponse: ZendeskUsersResponse = {
        users: [
          {
            id: 1,
            name: 'Test User',
            email: 'test@example.com',
            url: 'https://test.zendesk.com/api/v2/users/1.json',
            role: 'end-user',
            active: true,
            verified: true,
            suspended: false,
            chat_only: false,
            organization_id: null,
            default_group_id: null,
            locale: 'en-US',
            locale_id: 1,
            time_zone: 'Pacific Time (US & Canada)',
            phone: null,
            shared_phone_number: null,
            photo: null,
            external_id: null,
            alias: null,
            custom_role_id: null,
            details: null,
            notes: null,
            signature: null,
            ticket_restriction: null,
            only_private_comments: false,
            restricted_agent: false,
            tags: [],
            user_fields: {},
            created_at: '2023-01-01T00:00:00Z',
            updated_at: '2023-01-01T00:00:00Z',
            last_login_at: null,
            moderator: false,
            report_csv: false,
            shared: false,
            shared_agent: false,
            two_factor_auth_enabled: false
          }
        ],
        meta: {
          has_more: false,
          after_cursor: null,
          before_cursor: null
        },
        links: {
          prev: null,
          next: null
        }
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => mockResponse,
        headers: new Headers()
      } as Response) as any;

      const users = await client.fetchAllUsers();

      expect(users).toHaveLength(1);
      expect(users[0]?.name).toBe('Test User');
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('test-subdomain.zendesk.com/api/v2/users.json'),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': expect.stringContaining('Basic '),
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          })
        })
      );
    });

    it('should handle pagination correctly', async () => {
      const page1Response: ZendeskUsersResponse = {
        users: [
          {
            id: 1,
            name: 'User 1',
            email: 'user1@example.com',
            url: 'https://test.zendesk.com/api/v2/users/1.json',
            role: 'end-user',
            active: true,
            verified: true,
            suspended: false,
            chat_only: false,
            organization_id: null,
            default_group_id: null,
            locale: 'en-US',
            locale_id: 1,
            time_zone: 'Pacific Time (US & Canada)',
            phone: null,
            shared_phone_number: null,
            photo: null,
            external_id: null,
            alias: null,
            custom_role_id: null,
            details: null,
            notes: null,
            signature: null,
            ticket_restriction: null,
            only_private_comments: false,
            restricted_agent: false,
            tags: [],
            user_fields: {},
            created_at: '2023-01-01T00:00:00Z',
            updated_at: '2023-01-01T00:00:00Z',
            last_login_at: null,
            moderator: false,
            report_csv: false,
            shared: false,
            shared_agent: false,
            two_factor_auth_enabled: false
          }
        ],
        meta: {
          has_more: true,
          after_cursor: 'cursor123',
          before_cursor: null
        },
        links: {
          prev: null,
          next: 'https://test-subdomain.zendesk.com/api/v2/users.json?page[after]=cursor123'
        }
      };

      const page2Response: ZendeskUsersResponse = {
        users: [
          {
            id: 2,
            name: 'User 2',
            email: 'user2@example.com',
            url: 'https://test.zendesk.com/api/v2/users/2.json',
            role: 'agent',
            active: true,
            verified: true,
            suspended: false,
            chat_only: false,
            organization_id: null,
            default_group_id: null,
            locale: 'en-US',
            locale_id: 1,
            time_zone: 'Pacific Time (US & Canada)',
            phone: null,
            shared_phone_number: null,
            photo: null,
            external_id: null,
            alias: null,
            custom_role_id: null,
            details: null,
            notes: null,
            signature: null,
            ticket_restriction: null,
            only_private_comments: false,
            restricted_agent: false,
            tags: [],
            user_fields: {},
            created_at: '2023-01-02T00:00:00Z',
            updated_at: '2023-01-02T00:00:00Z',
            last_login_at: null,
            moderator: false,
            report_csv: false,
            shared: false,
            shared_agent: false,
            two_factor_auth_enabled: false
          }
        ],
        meta: {
          has_more: false,
          after_cursor: null,
          before_cursor: null
        },
        links: {
          prev: null,
          next: null
        }
      };

      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => page1Response,
          headers: new Headers()
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => page2Response,
          headers: new Headers()
        } as Response) as any;

      const users = await client.fetchAllUsers();

      expect(users).toHaveLength(2);
      expect(users[0]?.name).toBe('User 1');
      expect(users[1]?.name).toBe('User 2');
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('should handle 401 unauthorized error', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        text: async () => 'Unauthorized',
        headers: new Headers()
      } as Response) as any;

      await expect(client.fetchAllUsers()).rejects.toThrow('Invalid credentials');
    });

    it('should handle 403 forbidden error', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        text: async () => 'Forbidden',
        headers: new Headers()
      } as Response) as any;

      await expect(client.fetchAllUsers()).rejects.toThrow('Insufficient permissions');
    });

    it('should handle 404 not found error', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => 'Not Found',
        headers: new Headers()
      } as Response) as any;

      await expect(client.fetchAllUsers()).rejects.toThrow('Invalid subdomain');
    });

    it('should retry on rate limit (429)', async () => {
      const mockSuccessResponse: ZendeskUsersResponse = {
        users: [],
        meta: { has_more: false, after_cursor: null, before_cursor: null },
        links: { prev: null, next: null }
      };

      global.fetch = vi.fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          headers: new Headers({ 'Retry-After': '1' })
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockSuccessResponse,
          headers: new Headers()
        } as Response) as any;

      const users = await client.fetchAllUsers();

      expect(users).toHaveLength(0);
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('should handle network errors with retry', async () => {
      const mockSuccessResponse: ZendeskUsersResponse = {
        users: [],
        meta: { has_more: false, after_cursor: null, before_cursor: null },
        links: { prev: null, next: null }
      };

      global.fetch = vi.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => mockSuccessResponse,
          headers: new Headers()
        } as Response) as any;

      const users = await client.fetchAllUsers();

      expect(users).toHaveLength(0);
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('refuses cross-origin or insecure pagination URLs without sending credentials', async () => {
      const mockResponse: ZendeskUsersResponse = {
        users: [],
        meta: { has_more: true, after_cursor: 'c1', before_cursor: null },
        links: { prev: null, next: 'https://evil.example.com/api/v2/users.json' }
      };

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockResponse,
        headers: new Headers()
      } as Response) as any;

      await expect(client.fetchAllUsers()).rejects.toThrow(
        'Refusing to send credentials to unexpected URL origin'
      );
      expect(fetch).toHaveBeenCalledTimes(1);
    });
  });
});
