import { expect, type Locator, type Page } from "@playwright/test";
import type { RegisterFormDTO } from "@project-phatter/validation";
import { BasePage } from "./BasePage";

/**
 * Login / Register screen (rendered at "/" when no session exists).
 * Inputs are located by the `name` attribute that React Hook Form's
 * `register()` sets, so selectors follow the shared Zod schema field names.
 */
export class LoginPage extends BasePage {
  protected readonly path = "/";

  private readonly loginForm: Locator;
  private readonly registerForm: Locator;
  private readonly modeToggle: Locator;
  private readonly guestBtn: Locator;
  readonly errorBanner: Locator;

  constructor(page: Page) {
    super(page);
    this.loginForm = page.getByTestId("login-form");
    this.registerForm = page.getByTestId("register-form");
    this.modeToggle = page.getByTestId("auth-mode-toggle");
    this.guestBtn = page.getByTestId("guest-signin");
    this.errorBanner = page.getByTestId("auth-error");
  }

  async waitUntilLoaded(): Promise<void> {
    await expect(this.guestBtn).toBeVisible();
  }

  private field(form: Locator, name: string): Locator {
    return form.locator(`input[name="${name}"]`);
  }

  async switchToRegister(): Promise<void> {
    if (!(await this.registerForm.isVisible())) {
      await this.modeToggle.click();
    }
    await expect(this.registerForm).toBeVisible();
  }

  async switchToLogin(): Promise<void> {
    if (!(await this.loginForm.isVisible())) {
      await this.modeToggle.click();
    }
    await expect(this.loginForm).toBeVisible();
  }

  async login(identifier: string, password: string): Promise<void> {
    await this.switchToLogin();
    await this.field(this.loginForm, "identifier").fill(identifier);
    await this.field(this.loginForm, "password").fill(password);
    await this.loginForm.getByTestId("login-submit").click();
  }

  async fillRegistration(data: Partial<RegisterFormDTO>): Promise<void> {
    await this.switchToRegister();
    for (const key of ["username", "email", "password", "confirmPassword"] as const) {
      const value = data[key];
      if (value !== undefined) {
        await this.field(this.registerForm, key).fill(value);
      }
    }
  }

  async submitRegistration(): Promise<void> {
    await this.registerForm.getByTestId("register-submit").click();
  }

  async register(data: RegisterFormDTO): Promise<void> {
    await this.fillRegistration(data);
    await this.submitRegistration();
  }

  async signInAsGuest(): Promise<void> {
    await this.guestBtn.click();
  }

  /** Asserts a client-side (Zod / React Hook Form) validation message is shown. */
  async expectFieldError(message: string): Promise<void> {
    await expect(this.page.getByText(message, { exact: true })).toBeVisible();
  }

  async expectServerError(message: string | RegExp): Promise<void> {
    await expect(this.errorBanner).toContainText(message);
  }

  async expectDisplayed(): Promise<void> {
    await this.waitUntilLoaded();
  }
}
