import { describe, it, expect } from 'vitest';
import { createAuthHeader } from '../../src/utils/auth.ts';

describe('Auth Utils', () => {
  describe('createAuthHeader', () => {
    it('should create correct Base64 encoded auth header', () => {
      const email = 'user@example.com';
      const token = 'abcd1234';
      const header = createAuthHeader(email, token);

      const expectedCredentials = `${email}/token:${token}`;
      const expectedEncoded = Buffer.from(expectedCredentials).toString('base64');
      const expectedHeader = `Basic ${expectedEncoded}`;

      expect(header).toBe(expectedHeader);
    });

    it('should handle special characters in email and token', () => {
      const email = 'user+test@example.com';
      const token = 'abc123!@#$%';
      const header = createAuthHeader(email, token);

      expect(header).toMatch(/^Basic /);
      expect(header.length).toBeGreaterThan(10);
    });

    it('should throw error for missing email', () => {
      expect(() => createAuthHeader('', 'token123')).toThrow('Email and API token are required');
    });

    it('should throw error for missing token', () => {
      expect(() => createAuthHeader('user@example.com', '')).toThrow('Email and API token are required');
    });

    it('should produce different headers for different credentials', () => {
      const header1 = createAuthHeader('user1@example.com', 'token1');
      const header2 = createAuthHeader('user2@example.com', 'token2');

      expect(header1).not.toBe(header2);
    });
  });
});
