import { Router } from "express";
import {
  createGuestSession,
  getCurrentUser,
  logout,
  login,
  register,
  refreshToken,
  initiateGithubAuth,
  handleGithubCallback,
  initiateGoogleAuth,
  handleGoogleCallback,
  mockOAuthLogin,
} from "./auth.controller.js";
import { requireAuth } from "../../shared/middleware/auth.middleware.js";
import { isMockOAuthEnabled } from "../../shared/config/featureFlags.js";

const router: Router = Router();

// Guest Sandbox Access
router.post("/guest", createGuestSession);

// Standard Login & Register
router.post("/login", login);
router.post("/register", register);

// 🔑 Dual-Token: Silent refresh endpoint
// Called by the Axios interceptor when any API call returns 401.
// Does NOT use requireAuth — access token is expired by definition when this is hit.
router.post("/refresh", refreshToken);

// GitHub OAuth
router.get("/github", initiateGithubAuth);
router.get("/github/callback", handleGithubCallback);

// Google (Gmail) OAuth
router.get("/google", initiateGoogleAuth);
router.get("/google/callback", handleGoogleCallback);

// Mock / Development Social Login (Instant testing without API keys)
// Security: never exposed in production unless explicitly opted in via ENABLE_MOCK_OAUTH=true,
// otherwise anyone could sign in as the shared demo OAuth accounts.
if (isMockOAuthEnabled()) {
  router.get("/mock-oauth", mockOAuthLogin);
}

// Current User & Logout
router.get("/me", requireAuth, getCurrentUser);
router.post("/logout", logout);

export default router;