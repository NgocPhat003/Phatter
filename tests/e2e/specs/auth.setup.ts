import { mkdirSync, writeFileSync } from "node:fs";
import { test as setup, expect } from "@playwright/test";
import { ApiClient } from "../src/api/ApiClient";
import { AUTH_DIR, PRIMARY_USER_INFO, PRIMARY_USER_STATE } from "../src/config/env";
import { buildUser } from "../src/data/factories";

/**
 * Hybrid API → UI setup: register once through the REST API (fast, no UI flakiness)
 * and persist the HttpOnly session cookies as Playwright storageState, so every UI
 * spec starts already authenticated.
 */
setup("register primary user and persist session", async ({ request }) => {
  const api = new ApiClient(request);

  await expect
    .poll(async () => (await api.getStatus()).status(), {
      message: "API /api/status should be live before seeding",
      timeout: 30_000,
    })
    .toBe(200);

  const user = await api.registerUser(buildUser("primary"));

  const me = await api.me();
  expect(me.status()).toBe(200);

  mkdirSync(AUTH_DIR, { recursive: true });
  await request.storageState({ path: PRIMARY_USER_STATE });
  writeFileSync(PRIMARY_USER_INFO, JSON.stringify(user, null, 2));
});
