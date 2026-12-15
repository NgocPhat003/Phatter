import { expect, type Locator, type Page, type Response } from "@playwright/test";
import { SidebarNav } from "../components/SidebarNav";

/**
 * Abstract base for every page object.
 *
 * - Abstraction: subclasses declare their route via `path` and their readiness
 *   signal via `waitUntilLoaded()`; tests only call intent-level methods.
 * - Encapsulation: `page` is protected; specs interact through methods, never raw selectors.
 * - Composition: shared widgets (sidebar navigation) are exposed as component objects.
 */
export abstract class BasePage {
  /** Route relative to baseURL. */
  protected abstract readonly path: string;

  readonly sidebar: SidebarNav;

  protected readonly shieldTitle: Locator;

  constructor(protected readonly page: Page) {
    this.sidebar = new SidebarNav(page);
    this.shieldTitle = page.getByText("Phatter Gateway Shield");
  }

  /** Page-specific readiness signal (a landmark element is visible). */
  abstract waitUntilLoaded(): Promise<void>;

  async goto(): Promise<this> {
    await this.navigate(this.path);
    await this.waitUntilLoaded();
    return this;
  }

  /**
   * Navigates and waits for the Atmospheric Shield cold-start gateway to hand
   * control to React Router (it probes /api/status before mounting the app).
   */
  async navigate(path: string): Promise<void> {
    await this.page.goto(path);
    await this.waitForGateway();
  }

  async waitForGateway(): Promise<void> {
    await expect(this.shieldTitle).toBeHidden({ timeout: 20_000 });
  }

  /** Waits for an API response whose URL contains `urlPart` (optionally with an exact status). */
  waitForApi(urlPart: string, status?: number, method?: string): Promise<Response> {
    return this.page.waitForResponse(
      (res) =>
        res.url().includes(urlPart) &&
        (status === undefined || res.status() === status) &&
        (method === undefined || res.request().method() === method)
    );
  }

  async expectPath(expected: string | RegExp): Promise<void> {
    await expect(this.page).toHaveURL(
      typeof expected === "string" ? new RegExp(`${escapeRegExp(expected)}$`) : expected
    );
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.waitForGateway();
    await this.waitUntilLoaded();
  }

  async goBack(): Promise<void> {
    await this.page.goBack();
  }

  async goForward(): Promise<void> {
    await this.page.goForward();
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
