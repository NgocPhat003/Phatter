import { test, expect } from "../../src/fixtures/fixtures";
import { ApiClient } from "../../src/api/ApiClient";
import { buildPostContent, buildUser } from "../../src/data/factories";

/**
 * Pure HTTP contract tests (no browser). Each test gets an isolated cookie jar
 * via the `apiClient` fixture.
 */
test.describe("API contracts — gateway & health @api", () => {
  test("TC-API-01: GET /api/status is a zero-DB liveness probe", async ({ apiClient }) => {
    const res = await apiClient.getStatus();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ status: "live", service: "phatter-api" });
    expect(typeof body.uptime).toBe("number");
    expect(typeof body.timestamp).toBe("number");
  });

  test("TC-API-02: GET /api/health reports a connected database", async ({ apiClient }) => {
    const res = await apiClient.getHealth();
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ status: "ok", database: "connected" });
    expect(Number.isInteger(body.registeredUsers)).toBe(true);
  });
});

test.describe("API contracts — authentication @api @security", () => {
  test("TC-API-AUTH-01: register returns 201, a safe user DTO and hardened cookies", async ({ apiClient }) => {
    const user = buildUser("api");
    const res = await apiClient.registerRaw(user);

    expect(res.status()).toBe(201);
    const body = await res.json();
    expect(body.status).toBe("success");
    expect(body.user).toMatchObject({ username: user.username, email: user.email, isGuestSandbox: false });
    expect(body.user).not.toHaveProperty("passwordHash");

    const setCookies = res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie").map((h) => h.value);
    const access = setCookies.find((c) => c.startsWith("access_token="));
    const refresh = setCookies.find((c) => c.startsWith("refresh_token="));
    expect(access).toMatch(/HttpOnly/i);
    expect(refresh).toMatch(/HttpOnly/i);
    expect(refresh).toMatch(/Path=\/api\/auth/i);
  });

  test("TC-API-AUTH-02: register rejects invalid payloads with structured Zod errors", async ({ apiClient }) => {
    const res = await apiClient.registerRaw({ username: "x", email: "nope", password: "1" });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.status).toBe("error");
    const fields = (body.errors as Array<{ field: string }>).map((e) => e.field);
    expect(fields).toEqual(expect.arrayContaining(["username", "email", "password"]));
  });

  test("TC-API-AUTH-03: duplicate username is rejected", async ({ apiClient }) => {
    const user = buildUser("dup");
    await apiClient.registerUser(user);
    const res = await apiClient.registerRaw({ ...user, email: `other_${user.email}` });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toBe("Username is already taken");
  });

  test("TC-API-AUTH-04: login with wrong password returns a generic 401 (no user enumeration)", async ({ apiClient }) => {
    const user = buildUser("enum");
    await apiClient.registerUser(user);

    const wrongPw = await apiClient.loginRaw(user.username, "Wrong_password_1");
    const unknownUser = await apiClient.loginRaw("no_such_user_zz", "Wrong_password_1");

    expect(wrongPw.status()).toBe(401);
    expect(unknownUser.status()).toBe(401);
    expect((await wrongPw.json()).error).toBe((await unknownUser.json()).error);
  });

  test("TC-API-AUTH-05: protected routes return 401 without a session", async ({ apiClient }) => {
    expect((await apiClient.me()).status()).toBe(401);
    expect((await apiClient.createPostRaw({ content: "anon" })).status()).toBe(401);
  });

  test("TC-API-AUTH-06: refresh token rotation — a replayed refresh token revokes the session", async ({ playwright }) => {
    const ctx = await playwright.request.newContext();
    const api = new ApiClient(ctx);
    await api.registerUser(buildUser("rtr"));

    const stolen = (await ctx.storageState()).cookies.find((c) => c.name === "refresh_token");
    expect(stolen).toBeDefined();

    // Legitimate rotation
    expect((await api.refresh()).status()).toBe(200);

    // Attacker replays the old (already rotated) token from a separate client
    const attacker = await playwright.request.newContext({
      storageState: { cookies: [stolen!], origins: [] },
    });
    const replay = await new ApiClient(attacker).refresh();
    expect(replay.status()).toBe(401);
    expect((await replay.json()).error).toMatch(/compromised/i);

    // Reuse detection revoked the legitimate client's refresh token too
    expect((await api.refresh()).status()).toBe(401);

    await attacker.dispose();
    await ctx.dispose();
  });

  test("TC-API-AUTH-07: mock OAuth backdoor is not reachable when the server runs in production mode", async ({ request }) => {
    test.skip(process.env.E2E_SERVER_MODE !== "production", "only meaningful against a NODE_ENV=production server");
    const res = await request.get("/api/auth/mock-oauth?provider=github", { maxRedirects: 0 });
    expect(res.status()).toBe(404);
  });
});

test.describe("API contracts — CORS boundary @api @security", () => {
  test("TC-API-CORS-01: untrusted origins get no credentialed CORS grant", async ({ request }) => {
    for (const origin of ["https://evil.vercel.app", "http://localhost.attacker.com"]) {
      const res = await request.get("/api/status", { headers: { Origin: origin } });
      expect(res.headers()["access-control-allow-origin"], origin).toBeUndefined();
    }
  });
});

test.describe("API contracts — posts authorization @api @security", () => {
  test("TC-API-POST-01: create post validates content length via the shared schema", async ({ apiClient }) => {
    await apiClient.registerUser(buildUser("len"));
    const empty = await apiClient.createPostRaw({ content: "   " });
    const tooLong = await apiClient.createPostRaw({ content: "x".repeat(501) });
    expect(empty.status()).toBe(400);
    expect(tooLong.status()).toBe(400);
  });

  test("TC-API-POST-02: a user cannot delete another user's post (403)", async ({ playwright }) => {
    const ownerCtx = await playwright.request.newContext();
    const intruderCtx = await playwright.request.newContext();
    const owner = new ApiClient(ownerCtx);
    const intruder = new ApiClient(intruderCtx);

    await owner.registerUser(buildUser("owner"));
    await intruder.registerUser(buildUser("intr"));
    const post = await owner.createPost(buildPostContent());

    const res = await intruder.deletePostRaw(post.id);
    expect(res.status()).toBe(403);

    await owner.deletePost(post.id);
    await ownerCtx.dispose();
    await intruderCtx.dispose();
  });

  test("TC-API-POST-03: deleting a non-existent post returns 404", async ({ apiClient }) => {
    await apiClient.registerUser(buildUser("nf"));
    const res = await apiClient.deletePostRaw("does_not_exist_123");
    expect([400, 404]).toContain(res.status());
  });
});
