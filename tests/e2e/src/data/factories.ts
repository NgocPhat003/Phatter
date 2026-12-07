import { randomBytes } from "node:crypto";
import type { RegisterInput } from "@project-phatter/validation";

/** Short, collision-resistant suffix (usernames are capped at 20 chars). */
export const uniqueId = (bytes = 4): string => randomBytes(bytes).toString("hex");

export const DEFAULT_PASSWORD = "E2e_Passw0rd!";

/**
 * Builds a valid registration payload that satisfies the shared Zod RegisterSchema
 * (3–20 chars, [a-zA-Z0-9_]). Every call yields a brand-new identity so tests
 * stay isolated and can run in parallel against the same database.
 */
export function buildUser(prefix = "e2e"): RegisterInput & { password: string } {
  const id = uniqueId();
  const username = `${prefix}_${id}`.slice(0, 20);
  return {
    username,
    email: `${username}@e2e.phatter.test`,
    password: DEFAULT_PASSWORD,
    bio: "Created by the Playwright E2E suite",
  };
}

export function buildPostContent(tag?: string): string {
  const id = uniqueId(3);
  return tag ? `E2E post ${id} #${tag}` : `E2E post ${id}`;
}
