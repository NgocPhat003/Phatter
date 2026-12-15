import { readFileSync } from "node:fs";
import { test as base, expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { ApiClient, type AuthUser } from "../api/ApiClient";
import { PRIMARY_USER_INFO } from "../config/env";
import { buildUser } from "../data/factories";
import { FeedPage } from "../pages/FeedPage";
import { LoginPage } from "../pages/LoginPage";
import { MessagesPage } from "../pages/MessagesPage";

/** An isolated, already-authenticated browser session for multi-user scenarios. */
export interface UserSession {
  user: AuthUser;
  context: BrowserContext;
  page: Page;
  api: ApiClient;
}

type Fixtures = {
  loginPage: LoginPage;
  feedPage: FeedPage;
  messagesPage: MessagesPage;
  /** API client sharing the browser context's cookie jar (acts as the logged-in UI user). */
  sessionApi: ApiClient;
  /** API client with its own empty cookie jar (anonymous unless it logs in). */
  apiClient: ApiClient;
  /** The user persisted by the `setup` project and loaded via storageState. */
  primaryUser: AuthUser;
  /** Factory for extra users, each in its own BrowserContext (cleaned up automatically). */
  createUserSession: (prefix?: string) => Promise<UserSession>;
};

async function newRegisteredSession(browser: Browser, prefix: string): Promise<UserSession> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  const api = new ApiClient(page.request);
  const user = await api.registerUser(buildUser(prefix));
  return { user, context, page, api };
}

/**
 * Dependency-injection fixtures: specs declare what they need
 * (`async ({ feedPage, sessionApi }) => ...`) and Playwright builds and tears it down.
 */
export const test = base.extend<Fixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  feedPage: async ({ page }, use) => {
    await use(new FeedPage(page));
  },
  messagesPage: async ({ page }, use) => {
    await use(new MessagesPage(page));
  },
  sessionApi: async ({ page }, use) => {
    await use(new ApiClient(page.request));
  },
  apiClient: async ({ playwright }, use) => {
    const ctx = await playwright.request.newContext();
    await use(new ApiClient(ctx));
    await ctx.dispose();
  },
  primaryUser: async ({}, use) => {
    const user = JSON.parse(readFileSync(PRIMARY_USER_INFO, "utf-8")) as AuthUser;
    await use(user);
  },
  createUserSession: async ({ browser }, use) => {
    const sessions: UserSession[] = [];
    await use(async (prefix = "e2e") => {
      const session = await newRegisteredSession(browser, prefix);
      sessions.push(session);
      return session;
    });
    await Promise.all(sessions.map((s) => s.context.close()));
  },
});

export { expect };
