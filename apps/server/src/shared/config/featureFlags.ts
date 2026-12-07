import { env } from "./env.js";

/**
 * The mock social-login endpoint signs callers in as shared demo accounts with no
 * credentials. It is available in development/test, and in production only when
 * explicitly opted in with ENABLE_MOCK_OAUTH=true.
 */
export const isMockOAuthEnabled = (): boolean =>
  env.NODE_ENV !== "production" || env.ENABLE_MOCK_OAUTH;
