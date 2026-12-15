import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import request from "supertest";
import type { Express } from "express";

vi.mock("phatter-db", async () => {
  const { createMockDatabase } = await import("../helpers/mockDb.js");
  return { db: createMockDatabase().db };
});

/**
 * Boots a fresh copy of the Express app under the given environment.
 * Route registration and the CORS policy are evaluated at import time,
 * so each scenario needs its own module graph.
 */
async function loadApp(overrides: Record<string, string>): Promise<Express> {
  vi.resetModules();
  Object.assign(process.env, overrides);
  const mod = await import("../../app.js");
  return mod.app;
}

describe("Integration — Security boundaries (CORS & mock OAuth)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.ENABLE_MOCK_OAUTH;
    delete process.env.CORS_EXTRA_ORIGINS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("production mode", () => {
    const prodEnv = {
      NODE_ENV: "production",
      CLIENT_ORIGIN: "https://phatter-ngocphat003.vercel.app",
      GITHUB_CLIENT_ID: "",
      GOOGLE_CLIENT_ID: "",
    };

    it("does not expose GET /api/auth/mock-oauth", async () => {
      const app = await loadApp(prodEnv);
      const res = await request(app).get("/api/auth/mock-oauth?provider=github");
      expect(res.status).toBe(404);
      expect(res.headers["set-cookie"]).toBeUndefined();
    });

    it("redirects unconfigured OAuth providers back to the client with an error instead of mock login", async () => {
      const app = await loadApp(prodEnv);
      const res = await request(app).get("/api/auth/github");
      expect(res.status).toBe(302);
      expect(res.headers.location).toMatch(/^https:\/\/phatter-ngocphat003\.vercel\.app\/\?auth_error=/);
      expect(res.headers.location).not.toContain("mock-oauth");
    });

    it("exposes mock OAuth only when ENABLE_MOCK_OAUTH=true is set explicitly", async () => {
      const app = await loadApp({ ...prodEnv, ENABLE_MOCK_OAUTH: "true" });
      const res = await request(app).get("/api/auth/mock-oauth?provider=github");
      expect(res.status).not.toBe(404);
    });

    it("returns CORS credential headers for the production client origin", async () => {
      const app = await loadApp(prodEnv);
      const res = await request(app)
        .get("/api/status")
        .set("Origin", "https://phatter-ngocphat003.vercel.app");
      expect(res.status).toBe(200);
      expect(res.headers["access-control-allow-origin"]).toBe("https://phatter-ngocphat003.vercel.app");
      expect(res.headers["access-control-allow-credentials"]).toBe("true");
    });

    it.each(["https://evil.vercel.app", "http://localhost.attacker.com", "http://localhost:5173"])(
      "omits CORS headers for untrusted origin %s (browser blocks the response)",
      async (origin) => {
        const app = await loadApp(prodEnv);
        const res = await request(app).get("/api/status").set("Origin", origin);
        expect(res.headers["access-control-allow-origin"]).toBeUndefined();
        expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
      }
    );

    it("rejects untrusted preflight requests for credentialed writes", async () => {
      const app = await loadApp(prodEnv);
      const res = await request(app)
        .options("/api/posts")
        .set("Origin", "https://evil.vercel.app")
        .set("Access-Control-Request-Method", "POST");
      expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    });
  });

  describe("development mode", () => {
    it("keeps mock OAuth available for local testing", async () => {
      const app = await loadApp({ NODE_ENV: "development" });
      const res = await request(app).get("/api/auth/mock-oauth?provider=github");
      expect(res.status).not.toBe(404);
    });

    it("trusts loopback dev servers", async () => {
      const app = await loadApp({ NODE_ENV: "development" });
      const res = await request(app).get("/api/status").set("Origin", "http://localhost:5173");
      expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    });
  });
});
