import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Component object for the accessible `ConfirmModal` (role="dialog", aria-modal).
 */
export class ConfirmDialog {
  readonly root: Locator;
  private readonly confirmBtn: Locator;
  private readonly cancelBtn: Locator;

  constructor(page: Page, title: string) {
    this.root = page.getByRole("dialog", { name: title });
    this.confirmBtn = this.root.getByTestId("confirm-modal-confirm");
    this.cancelBtn = this.root.getByTestId("confirm-modal-cancel");
  }

  async expectOpen(): Promise<void> {
    await expect(this.root).toBeVisible();
    await expect(this.root).toHaveAttribute("aria-modal", "true");
  }

  async confirm(): Promise<void> {
    await this.confirmBtn.click();
    await expect(this.root).toBeHidden();
  }

  async cancel(): Promise<void> {
    await this.cancelBtn.click();
    await expect(this.root).toBeHidden();
  }

  async dismissWithEscape(): Promise<void> {
    await this.root.page().keyboard.press("Escape");
    await expect(this.root).toBeHidden();
  }
}
