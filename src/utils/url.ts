export function assertSameOriginUrl(targetUrl: string, baseUrl: string): string {
  let target: URL;
  try {
    target = new URL(targetUrl);
  } catch {
    throw new Error(`Refusing to send credentials to invalid URL: ${targetUrl}`);
  }

  const expected = new URL(baseUrl);
  if (target.protocol !== "https:" || target.origin !== expected.origin) {
    throw new Error(
      `Refusing to send credentials to unexpected URL origin: ${target.origin}`
    );
  }

  return target.toString();
}
