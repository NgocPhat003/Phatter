import { expect, type Locator, type Page } from "@playwright/test";
import { BasePage } from "./BasePage";
import { PostCard } from "../components/PostCard";

/**
 * Home timeline: composer + post feed.
 */
export class FeedPage extends BasePage {
  protected readonly path = "/";

  private readonly composerInput: Locator;
  private readonly publishBtn: Locator;
  private readonly composerError: Locator;
  private readonly postCards: Locator;

  constructor(page: Page) {
    super(page);
    this.composerInput = page.getByTestId("composer-input");
    this.publishBtn = page.getByTestId("composer-submit");
    this.composerError = page.getByTestId("composer-error");
    this.postCards = page.getByTestId("post-card");
  }

  async waitUntilLoaded(): Promise<void> {
    await expect(this.composerInput).toBeVisible();
  }

  async createPost(content: string): Promise<PostCard> {
    await this.composerInput.fill(content);
    const created = this.waitForApi("/api/posts", 201, "POST");
    await this.publishBtn.click();
    await created;
    const card = this.post(content);
    await card.expectVisible();
    return card;
  }

  async expectPublishDisabled(): Promise<void> {
    await expect(this.publishBtn).toBeDisabled();
  }

  async typeIntoComposer(text: string): Promise<void> {
    await this.composerInput.fill(text);
  }

  /** Locates a post card by a unique snippet of its content. */
  post(contentSnippet: string): PostCard {
    return new PostCard(
      this.postCards.filter({ has: this.page.getByTestId("post-content").getByText(contentSnippet) }).first()
    );
  }

  async expectPostVisible(contentSnippet: string): Promise<void> {
    await expect(this.post(contentSnippet).root).toBeVisible();
  }

  async expectPostAbsent(contentSnippet: string): Promise<void> {
    await expect(this.post(contentSnippet).root).toHaveCount(0);
  }

  async deletePostWithConfirmModal(contentSnippet: string): Promise<void> {
    const dialog = await this.post(contentSnippet).requestDelete();
    const deleted = this.waitForApi("/api/posts/", 200, "DELETE");
    await dialog.confirm();
    await deleted;
    await this.expectPostAbsent(contentSnippet);
  }

  async expectComposerError(message: string | RegExp): Promise<void> {
    await expect(this.composerError).toContainText(message);
  }
}
