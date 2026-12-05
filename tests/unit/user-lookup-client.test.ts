import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from "vitest";
import { UserLookupClient } from "../../src/services/user-lookup-client.ts";
import { Logger } from "../../src/utils/logger.ts";

describe("UserLookupClient", () => {
  const originalFetch = global.fetch;
  const baseUrl = "https://test-subdomain.zendesk.com/api/v2";
  const logger = new Logger();

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    globalThis.fetch = vi.fn() as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  const createResponse = (data: unknown, status = 200) =>
    ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => data,
      text: async () => JSON.stringify(data),
      headers: new Headers(),
    } as unknown as Response);

  const createClient = () =>
    new UserLookupClient("test-subdomain", "agent@example.com", "token", logger);

  it("fetches unique users by id in batches of 100", async () => {
    (fetch as unknown as Mock)
      .mockResolvedValueOnce(
        createResponse({
          users: Array.from({ length: 100 }, (_, index) => ({
            id: index + 1,
            name: `User ${index + 1}`,
            email: `user${index + 1}@example.com`,
          })),
        })
      )
      .mockResolvedValueOnce(
        createResponse({
          users: [{ id: 101, name: "User 101", email: null }],
        })
      );

    const users = await createClient().fetchUsersByIds([
      ...Array.from({ length: 101 }, (_, index) => index + 1),
      101,
    ]);

    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as unknown as Mock).mock.calls[0]![0]).toBe(
      `${baseUrl}/users/show_many.json?ids=${Array.from(
        { length: 100 },
        (_, index) => index + 1
      ).join(",")}`
    );
    expect((fetch as unknown as Mock).mock.calls[1]![0]).toBe(
      `${baseUrl}/users/show_many.json?ids=101`
    );
    expect(users.get(1)).toEqual({
      name: "User 1",
      email: "user1@example.com",
    });
    expect(users.get(101)).toEqual({
      name: "User 101",
      email: "",
    });
  });

  it("continues with later batches when one batch fails", async () => {
    (fetch as unknown as Mock)
      .mockResolvedValueOnce(createResponse({ error: "bad gateway" }, 502))
      .mockResolvedValueOnce(createResponse({ error: "bad gateway" }, 502))
      .mockResolvedValueOnce(createResponse({ error: "bad gateway" }, 502))
      .mockResolvedValueOnce(
        createResponse({
          users: [
            {
              id: 101,
              name: "Recovered User",
              email: "recovered@example.com",
            },
          ],
        })
      );

    const users = await createClient().fetchUsersByIds([
      ...Array.from({ length: 101 }, (_, index) => index + 1),
    ]);

    expect(fetch).toHaveBeenCalledTimes(4);
    expect(users.get(101)).toEqual({
      name: "Recovered User",
      email: "recovered@example.com",
    });
    expect(users.has(1)).toBe(false);
  });
});
