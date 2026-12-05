export function createAuthHeader(email: string, apiToken: string): string {
  if (!email || !apiToken) {
    throw new Error('Email and API token are required for authentication');
  }
  
  const credentials = `${email}/token:${apiToken}`;
  const encoded = Buffer.from(credentials).toString('base64');
  return `Basic ${encoded}`;
}
