import { expect, type Locator, type Page } from "@playwright/test";
import { BasePage } from "./BasePage";

/**
 * Direct Messages: conversation list + real-time (Socket.io) chat pane.
 */
export class MessagesPage extends BasePage {
  protected readonly path = "/messages";

  private readonly messageInput: Locator;
  private readonly sendBtn: Locator;
  private readonly bubbles: Locator;
  readonly typingIndicator: Locator;

  constructor(page: Page) {
    super(page);
    this.messageInput = page.getByTestId("message-input");
    this.sendBtn = page.getByTestId("message-send");
    this.bubbles = page.getByTestId("message-bubble");
    this.typingIndicator = page.getByTestId("typing-indicator");
  }

  async waitUntilLoaded(): Promise<void> {
    await this.sidebar.expectVisible();
    await expect(this.page).toHaveURL(/\/messages/);
  }

  conversation(username: string): Locator {
    return this.page.locator(`[data-testid="conversation-item"][data-username="${username}"]`);
  }

  async selectConversation(username: string): Promise<void> {
    const loaded = this.waitForApi("/api/messages/", 200, "GET");
    await this.conversation(username).click();
    await loaded;
    await expect(this.messageInput).toBeVisible();
  }

  async typeMessage(text: string): Promise<void> {
    await this.messageInput.fill(text);
  }

  async sendMessage(text: string): Promise<void> {
    await this.typeMessage(text);
    await this.sendBtn.click();
    await expect(this.messageInput).toHaveValue("");
  }

  bubble(text: string): Locator {
    return this.bubbles.filter({ hasText: text });
  }

  async expectMessageVisible(text: string, from: "self" | "partner"): Promise<void> {
    const bubble = this.bubble(text);
    await expect(bubble).toBeVisible();
    await expect(bubble).toHaveAttribute("data-self", from === "self" ? "true" : "false");
  }
}
