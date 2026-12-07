import { test, expect } from "../../src/fixtures/fixtures";
import { buildUser } from "../../src/data/factories";
import { FeedPage } from "../../src/pages/FeedPage";

test.describe("Atmospheric Shield — cold-start gateway @gateway", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("TC-E2E-GW-01: holds the router behind the shield until /api/status returns 200", async ({ page, loginPage }) => {
    let probes = 0;

    // Simulate a sleeping Render container: the first two probes fail with 503.
    await page.route("**/api/status", async (route) => {
      probes += 1;
      if (probes <= 2) {
        await route.fulfill({ status: 503, body: "Service Unavailable" });
      } else {
        await route.continue();
      }
    });

    await page.goto("/");

    await expect(page.getByText("Phatter Gateway Shield")).toBeVisible();
    await expect(page.getByText("Atmospheric Shield Active")).toBeVisible();
    // The router (and therefore the login form) must not mount while the backend is down.
    await expect(page.getByTestId("guest-signin")).toHaveCount(0);

    await expect.poll(() => probes, { timeout: 15_000 }).toBeGreaterThanOrEqual(3);

    await loginPage.waitForGateway();
    await loginPage.expectDisplayed();
  });
});

test.describe("Authentication flows @auth", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test("TC-E2E-AUTH-01: register form blocks mismatched passwords client-side", async ({ page, loginPage }) => {
    const user = buildUser();
    let registerCalled = false;
    page.on("request", (req) => {
      if (req.url().includes("/api/auth/register")) registerCalled = true;
    });

    await loginPage.fillRegistration({ ...user, confirmPassword: "Different_123" });
    await loginPage.submitRegistration();

    await loginPage.expectFieldError("Passwords do not match");
    expect(registerCalled, "invalid form must not reach the API").toBe(false);
  });

  test("TC-E2E-AUTH-02: register form surfaces shared Zod schema rules", async ({ loginPage }) => {
    await loginPage.fillRegistration({
      username: "a!",
      email: "not-an-email",
      password: "123",
      confirmPassword: "123",
    });
    await loginPage.submitRegistration();

    await loginPage.expectFieldError("Username must be at least 3 characters");
    await loginPage.expectFieldError("Please enter a valid email address");
    await loginPage.expectFieldError("Password must be at least 6 characters");
  });

  test("TC-E2E-AUTH-03: new user can register and lands on the timeline", async ({ page, loginPage }) => {
    const user = buildUser("reg");
    await loginPage.register({ ...user, confirmPassword: user.password });

    const feed = new FeedPage(page);
    await feed.waitUntilLoaded();
    await feed.sidebar.expectVisible();
  });

  test("TC-E2E-AUTH-04: existing user can sign in and the session survives a reload", async ({ page, loginPage, apiClient }) => {
    const user = buildUser("login");
    await apiClient.registerUser(user);

    await loginPage.login(user.username, user.password);

    const feed = new FeedPage(page);
    await feed.waitUntilLoaded();

    // HttpOnly cookies must be set and invisible to page JavaScript (XSS hardening).
    const cookies = await page.context().cookies();
    const access = cookies.find((c) => c.name === "access_token");
    expect(access?.httpOnly).toBe(true);
    expect(await page.evaluate(() => document.cookie)).not.toContain("access_token");

    await feed.reload();
    await feed.sidebar.expectVisible();
  });

  test("TC-E2E-AUTH-05: wrong password shows a generic server error", async ({ loginPage, apiClient }) => {
    const user = buildUser("badpw");
    await apiClient.registerUser(user);

    await loginPage.login(user.username, "Wrong_password_1");

    await loginPage.expectServerError(/Invalid username\/email or password/);
  });

  test("TC-E2E-AUTH-06: guest sandbox signs in with one click", async ({ page, loginPage }) => {
    await loginPage.signInAsGuest();

    const feed = new FeedPage(page);
    await feed.waitUntilLoaded();
  });

  test("TC-E2E-AUTH-07: logout returns to the login screen and clears the session", async ({ page, loginPage }) => {
    await loginPage.signInAsGuest();
    const feed = new FeedPage(page);
    await feed.waitUntilLoaded();

    await feed.sidebar.logout();
    await loginPage.expectDisplayed();

    await page.reload();
    await loginPage.waitForGateway();
    await loginPage.expectDisplayed();
  });
});
