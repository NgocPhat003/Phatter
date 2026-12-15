import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Web client under test (Vite dev server or `vite preview`). */
export const E2E_BASE_URL = (process.env.E2E_BASE_URL ?? "http://localhost:5173").replace(/\/+$/, "");

/** Express API under test. */
export const API_URL = (process.env.E2E_API_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** Persisted authenticated browser state produced by the `setup` project. */
export const AUTH_DIR = path.resolve(here, "../../.auth");
export const PRIMARY_USER_STATE = path.join(AUTH_DIR, "primary-user.json");
export const PRIMARY_USER_INFO = path.join(AUTH_DIR, "primary-user.meta.json");

/**
 * Guard rail: the suite registers users and writes posts, so it must never
 * point at the live demo unless someone opts in deliberately.
 */
export function assertSafeTarget(): void {
  const remote = [E2E_BASE_URL, API_URL].some(
    (u) => /onrender\.com|vercel\.app/i.test(u)
  );
  if (remote && process.env.E2E_ALLOW_REMOTE !== "1") {
    throw new Error(
      `Refusing to run E2E against a deployed environment (${E2E_BASE_URL}, ${API_URL}). ` +
        `Set E2E_ALLOW_REMOTE=1 to override.`
    );
  }
}
