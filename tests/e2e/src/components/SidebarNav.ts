import { expect, type Locator, type Page } from "@playwright/test";

export type NavTab =
  | "timeline"
  | "notifications"
  | "hashtags"
  | "messages"
  | "bookmarks"
  | "directory";

/**
 * Component object for the left navigation rail.
 * Works on desktop (labelled sidebar) and narrow/mobile viewports (icon rail),
 * because it targets stable test IDs rather than visible label text.
 */
export class SidebarNav {
  private readonly logoutBtn: Locator;

  constructor(private readonly page: Page) {
    this.logoutBtn = page.getByTestId("nav-logout");
  }

  item(tab: NavTab): Locator {
    return this.page.getByTestId(`nav-${tab}`);
  }

  async open(tab: NavTab): Promise<void> {
    await this.item(tab).click();
  }

  async expectVisible(): Promise<void> {
    await expect(this.item("timeline")).toBeVisible();
  }

  async logout(): Promise<void> {
    await this.logoutBtn.click();
  }
}
