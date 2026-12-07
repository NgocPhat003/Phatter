import { test, expect } from "../../src/fixtures/fixtures";
import { uniqueId } from "../../src/data/factories";
import { MessagesPage } from "../../src/pages/MessagesPage";

test.describe("Direct Messages — real-time Socket.io delivery @realtime", () => {
  test("TC-E2E-MSG-01: two isolated browsers exchange messages live without a reload", async ({ createUserSession }) => {
    // Two independent BrowserContexts = two users with separate cookie jars and sockets.
    const alice = await createUserSession("alice");
    const bob = await createUserSession("bob");

    // Seed the conversation via the API so it appears in both conversation lists
    // (with full partner identity, including the id the socket layer routes on).
    const opener = `hello ${uniqueId(3)}`;
    await alice.api.sendDirectMessage(bob.user.id, opener);

    const alicePage = new MessagesPage(alice.page);
    const bobPage = new MessagesPage(bob.page);
    await Promise.all([alicePage.goto(), bobPage.goto()]);

    await alicePage.selectConversation(bob.user.username);
    await bobPage.selectConversation(alice.user.username);

    await alicePage.expectMessageVisible(opener, "self");
    await bobPage.expectMessageVisible(opener, "partner");

    // Alice → Bob, delivered over WebSocket
    const ping = `ping ${uniqueId(3)}`;
    await alicePage.sendMessage(ping);
    await alicePage.expectMessageVisible(ping, "self");
    await bobPage.expectMessageVisible(ping, "partner");

    // Bob → Alice
    const pong = `pong ${uniqueId(3)}`;
    await bobPage.sendMessage(pong);
    await alicePage.expectMessageVisible(pong, "partner");
  });

  test("TC-E2E-MSG-02: partner sees a typing indicator while the other user types", async ({ createUserSession }) => {
    const alice = await createUserSession("alice");
    const bob = await createUserSession("bob");
    await alice.api.sendDirectMessage(bob.user.id, `hi ${uniqueId(3)}`);

    const alicePage = new MessagesPage(alice.page);
    const bobPage = new MessagesPage(bob.page);
    await Promise.all([alicePage.goto(), bobPage.goto()]);
    await alicePage.selectConversation(bob.user.username);
    await bobPage.selectConversation(alice.user.username);

    await alice.page.getByTestId("message-input").pressSequentially("typing...", { delay: 30 });
    await expect(bobPage.typingIndicator).toBeVisible();
    await expect(bobPage.typingIndicator).toContainText(`${alice.user.username} is typing`);
  });

  /**
   * BUG-005 (open): deep-linking to /messages/:username builds a partner object with
   * only a username, so the client requests GET /api/messages/undefined and the socket
   * emits to receiverId=undefined. Marked `test.fail` so the suite stays green while the
   * defect is tracked; once fixed, Playwright will flag this test as "unexpectedly passed".
   */
  test("TC-E2E-MSG-03: deep link /messages/:username opens a working chat [BUG-005]", async ({ createUserSession }) => {
    test.fail(true, "BUG-005: /messages/:username deep link has no partner id");

    const alice = await createUserSession("alice");
    const bob = await createUserSession("bob");

    const requested: string[] = [];
    alice.page.on("request", (r) => {
      if (r.url().includes("/api/messages/")) requested.push(r.url());
    });

    const alicePage = new MessagesPage(alice.page);
    await alicePage.navigate(`/messages/${bob.user.username}`);
    await alicePage.waitUntilLoaded();
    await expect(alice.page.getByTestId("message-input")).toBeVisible();

    await expect.poll(() => requested.length).toBeGreaterThan(0);
    expect(requested.some((u) => u.endsWith("/api/messages/undefined"))).toBe(false);
  });
});
