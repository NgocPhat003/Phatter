import { expect, type Locator } from "@playwright/test";
import { ConfirmDialog } from "./ConfirmDialog";

/**
 * Component object wrapping a single `<article data-testid="post-card">`.
 * Scoped to its root locator so actions never leak to other posts in the feed.
 */
export class PostCard {
  private readonly likeBtn: Locator;
  private readonly bookmarkBtn: Locator;
  private readonly deleteBtn: Locator;
  readonly content: Locator;

  constructor(readonly root: Locator) {
    this.likeBtn = root.getByTestId("post-like");
    this.bookmarkBtn = root.getByTestId("post-bookmark");
    this.deleteBtn = root.getByTestId("post-delete");
    this.content = root.getByTestId("post-content");
  }

  async expectVisible(): Promise<void> {
    await expect(this.root).toBeVisible();
  }

  async like(): Promise<void> {
    await this.likeBtn.click();
    await expect(this.likeBtn).toHaveAttribute("aria-pressed", "true");
  }

  async unlike(): Promise<void> {
    await this.likeBtn.click();
    await expect(this.likeBtn).toHaveAttribute("aria-pressed", "false");
  }

  async likeCount(): Promise<number> {
    return Number((await this.likeBtn.innerText()).trim());
  }

  async bookmark(): Promise<void> {
    await this.bookmarkBtn.click();
    await expect(this.bookmarkBtn).toHaveAttribute("aria-pressed", "true");
  }

  async clickHashtag(tag: string): Promise<void> {
    await this.root.getByRole("button", { name: `#${tag.replace(/^#/, "")}`, exact: true }).click();
  }

  /** Opens the delete confirmation and returns the dialog so the caller decides confirm vs cancel. */
  async requestDelete(): Promise<ConfirmDialog> {
    await this.deleteBtn.click();
    const dialog = new ConfirmDialog(this.root.page(), "Delete Post");
    await dialog.expectOpen();
    return dialog;
  }
}
