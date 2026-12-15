import { describe, it, expect } from "vitest";
import { createOriginPolicy, PRODUCTION_CLIENT_ORIGIN } from "../../shared/config/cors.js";
import {
  productionEnvSchema,
  DEFAULT_JWT_SECRET,
  DEFAULT_JWT_REFRESH_SECRET,
} from "../../shared/config/env.js";

describe("Security Config — CORS origin policy", () => {
  const prodPolicy = createOriginPolicy({
    clientOrigin: "https://phatter-ngocphat003.vercel.app",
    extraOrigins: "https://phatter-git-preview-ngocphat003.vercel.app, https://staging.example.com/",
    nodeEnv: "production",
  });
  const devPolicy = createOriginPolicy({
    clientOrigin: "http://localhost:5173",
    nodeEnv: "development",
  });

  it("allows requests without an Origin header (curl, server-to-server)", () => {
    expect(prodPolicy(undefined)).toBe(true);
    expect(prodPolicy(null)).toBe(true);
  });

  it("allows the canonical production client and explicitly listed extra origins", () => {
    expect(prodPolicy(PRODUCTION_CLIENT_ORIGIN)).toBe(true);
    expect(prodPolicy("https://phatter-git-preview-ngocphat003.vercel.app")).toBe(true);
    // Trailing slash in config is normalised
    expect(prodPolicy("https://staging.example.com")).toBe(true);
  });

  it.each([
    ["any other Vercel-hosted site", "https://evil.vercel.app"],
    ["a lookalike Vercel subdomain", "https://phatter-ngocphat003.vercel.app.evil.com"],
    ["a hostname that merely contains localhost", "http://localhost.attacker.com"],
    ["a path-embedded localhost", "https://attacker.com/localhost"],
    ["loopback in production", "http://localhost:5173"],
    ["127.0.0.1 in production", "http://127.0.0.1:5173"],
    ["the literal null origin (sandboxed iframes)", "null"],
  ])("rejects %s in production", (_label, origin) => {
    expect(prodPolicy(origin)).toBe(false);
  });

  it("allows loopback origins on any port outside production", () => {
    expect(devPolicy("http://localhost:5173")).toBe(true);
    expect(devPolicy("http://localhost:4173")).toBe(true);
    expect(devPolicy("http://127.0.0.1:3000")).toBe(true);
  });

  it("still rejects lookalike and non-http loopback origins outside production", () => {
    expect(devPolicy("http://localhost.attacker.com")).toBe(false);
    expect(devPolicy("http://127.0.0.1.nip.io")).toBe(false);
    expect(devPolicy("file://localhost")).toBe(false);
    expect(devPolicy("not a url")).toBe(false);
  });
});

describe("Security Config — production environment hardening", () => {
  const base = {
    DATABASE_URL: "postgresql://u:p@localhost:5432/db",
    NODE_ENV: "production",
  };
  const strongAccess = "a".repeat(48);
  const strongRefresh = "b".repeat(48);

  it("accepts strong, distinct secrets in production", () => {
    const result = productionEnvSchema.safeParse({
      ...base,
      JWT_SECRET: strongAccess,
      JWT_REFRESH_SECRET: strongRefresh,
    });
    expect(result.success).toBe(true);
  });

  it("rejects missing secrets in production (public fallbacks would be used)", () => {
    const result = productionEnvSchema.safeParse(base);
    expect(result.success).toBe(false);
    const paths = result.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["JWT_SECRET", "JWT_REFRESH_SECRET"]));
  });

  it("rejects the documented fallback secrets explicitly set in production", () => {
    const result = productionEnvSchema.safeParse({
      ...base,
      JWT_SECRET: DEFAULT_JWT_SECRET,
      JWT_REFRESH_SECRET: DEFAULT_JWT_REFRESH_SECRET,
    });
    expect(result.success).toBe(false);
  });

  it("rejects secrets shorter than 32 characters in production", () => {
    const result = productionEnvSchema.safeParse({
      ...base,
      JWT_SECRET: "short",
      JWT_REFRESH_SECRET: strongRefresh,
    });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.path).toEqual(["JWT_SECRET"]);
  });

  it("rejects identical access and refresh secrets in production", () => {
    const result = productionEnvSchema.safeParse({
      ...base,
      JWT_SECRET: strongAccess,
      JWT_REFRESH_SECRET: strongAccess,
    });
    expect(result.success).toBe(false);
  });

  it("keeps the developer-friendly fallbacks outside production", () => {
    const result = productionEnvSchema.safeParse({ ...base, NODE_ENV: "development" });
    expect(result.success).toBe(true);
    expect(result.data!.JWT_SECRET).toBe(DEFAULT_JWT_SECRET);
    expect(result.data!.ENABLE_MOCK_OAUTH).toBe(false);
  });
});
