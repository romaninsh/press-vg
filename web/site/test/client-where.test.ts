// How the client sends two conditions on one column (search words are ANDed on `haystack`).
import { describe, expect, it } from "vitest";
import { MockServer, createTestVantage } from "@vantage-ui/client/testing";

describe("client where", () => {
  it("keeps both conditions on the same column when where() is chained", async () => {
    const server = MockServer.withTable("posts", [
      { id: "1", haystack: "lisbon trams" },
      { id: "2", haystack: "lisbon food" },
      { id: "3", haystack: "porto trams" },
    ]);
    const { db } = createTestVantage(server, { token: "test" });
    const c = db.table("posts").where({ haystack: { like: "%lisbon%" } }).where({ haystack: { like: "%trams%" } });
    await c.load();
    expect(server.opened.at(-1)).toEqual({ table: "posts", where: [["haystack", "like", "%lisbon%"], ["haystack", "like", "%trams%"]] });
  });
});
