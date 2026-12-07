import { expect, type APIRequestContext, type APIResponse } from "@playwright/test";
import type { CreatePostInput, RegisterInput } from "@project-phatter/validation";
import { API_URL } from "../config/env";

export interface AuthUser {
  id: string;
  username: string;
  email?: string;
  isGuestSandbox: boolean;
}

export interface PostDto {
  id: string;
  content: string;
  authorId: string;
  imageUrl?: string | null;
}

/**
 * Thin, typed REST client used for test-data setup/teardown and API contract checks.
 *
 * Encapsulation: tests never build URLs or parse envelopes themselves.
 * Cookies: the wrapped APIRequestContext keeps its own cookie jar, so a client
 * built from `page.request` shares the browser session, while one built from the
 * `request` fixture is an isolated API-only session.
 */
export class ApiClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly baseUrl: string = API_URL
  ) {}

  private url(path: string): string {
    return `${this.baseUrl}/api${path}`;
  }

  // ─── Raw calls (for contract tests that assert on status/headers) ─────────────

  getStatus(): Promise<APIResponse> {
    return this.request.get(this.url("/status"));
  }

  getHealth(): Promise<APIResponse> {
    return this.request.get(this.url("/health"));
  }

  registerRaw(payload: unknown): Promise<APIResponse> {
    return this.request.post(this.url("/auth/register"), { data: payload });
  }

  loginRaw(identifier: string, password: string): Promise<APIResponse> {
    return this.request.post(this.url("/auth/login"), { data: { identifier, password } });
  }

  me(): Promise<APIResponse> {
    return this.request.get(this.url("/auth/me"));
  }

  refresh(): Promise<APIResponse> {
    return this.request.post(this.url("/auth/refresh"));
  }

  logout(): Promise<APIResponse> {
    return this.request.post(this.url("/auth/logout"));
  }

  createPostRaw(payload: unknown): Promise<APIResponse> {
    return this.request.post(this.url("/posts"), { data: payload });
  }

  deletePostRaw(id: string): Promise<APIResponse> {
    return this.request.delete(this.url(`/posts/${encodeURIComponent(id)}`));
  }

  getFeed(): Promise<APIResponse> {
    return this.request.get(this.url("/posts"));
  }

  // ─── Typed helpers (assert success, return domain objects) ────────────────────

  async registerUser(payload: RegisterInput): Promise<AuthUser> {
    const res = await this.registerRaw(payload);
    await this.expectStatus(res, 201, "register");
    return (await res.json()).user as AuthUser;
  }

  async signInAsGuest(): Promise<AuthUser> {
    const res = await this.request.post(this.url("/auth/guest"));
    await this.expectStatus(res, 201, "guest sign-in");
    return (await res.json()).user as AuthUser;
  }

  async createPost(content: string, imageUrl?: string): Promise<PostDto> {
    const body: CreatePostInput = { content, ...(imageUrl ? { imageUrl } : {}) };
    const res = await this.createPostRaw(body);
    await this.expectStatus(res, 201, "create post");
    return (await res.json()).post as PostDto;
  }

  async deletePost(id: string): Promise<void> {
    const res = await this.deletePostRaw(id);
    await this.expectStatus(res, 200, "delete post");
  }

  async sendDirectMessage(partnerId: string, content: string): Promise<void> {
    const res = await this.request.post(this.url(`/messages/${encodeURIComponent(partnerId)}`), {
      data: { content },
    });
    await this.expectStatus(res, 201, "send direct message");
  }

  private async expectStatus(res: APIResponse, expected: number, action: string): Promise<void> {
    expect(
      res.status(),
      `${action} should return ${expected}; body: ${await res.text()}`
    ).toBe(expected);
  }
}
