import { env } from "./env.js";

/**
 * Canonical production frontend origin (Vercel).
 */
export const PRODUCTION_CLIENT_ORIGIN = "https://phatter-ngocphat003.vercel.app";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface OriginPolicyOptions {
  clientOrigin: string;
  /** Comma-separated list of additional exact origins (e.g. Vercel preview URLs). */
  extraOrigins?: string;
  nodeEnv: "development" | "production" | "test";
}

/**
 * Builds a strict origin predicate.
 *
 * Security rules:
 * - Only EXACT origin matches are trusted (no suffix / substring matching —
 *   `*.vercel.app` is shared by every Vercel customer, and substring checks like
 *   `includes("localhost")` accept `http://localhost.attacker.com`).
 * - Loopback origins are only trusted outside production, and are matched on the
 *   parsed hostname rather than the raw string.
 * - Requests without an Origin header (curl, server-to-server, same-origin GETs)
 *   are allowed; browsers always send Origin on cross-site credentialed requests.
 */
export function createOriginPolicy(options: OriginPolicyOptions) {
  const allowed = new Set<string>(
    [
      options.clientOrigin,
      PRODUCTION_CLIENT_ORIGIN,
      ...(options.extraOrigins ?? "").split(","),
    ]
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  );

  return function isAllowedOrigin(origin: string | undefined | null): boolean {
    if (!origin) return true;

    if (allowed.has(origin)) return true;

    if (options.nodeEnv !== "production") {
      try {
        const url = new URL(origin);
        return (
          (url.protocol === "http:" || url.protocol === "https:") &&
          LOOPBACK_HOSTS.has(url.hostname)
        );
      } catch {
        return false;
      }
    }

    return false;
  };
}

/**
 * Origin predicate bound to the validated runtime environment.
 * Shared by the Express CORS middleware and the Socket.io server.
 */
export const isAllowedOrigin = createOriginPolicy({
  clientOrigin: env.CLIENT_ORIGIN,
  extraOrigins: env.CORS_EXTRA_ORIGINS,
  nodeEnv: env.NODE_ENV,
});

/**
 * Callback adapter for `cors` / Socket.io `cors.origin`.
 * Disallowed origins receive no CORS headers (the browser blocks the response)
 * instead of a 500 error.
 */
export const corsOriginCallback = (
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void
) => {
  callback(null, isAllowedOrigin(origin));
};
