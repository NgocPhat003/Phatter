import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import {
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} from "../../shared/utils/jwt.util.js";
import { jwtConfig } from "../../shared/config/jwt.config.js";

describe("jwt.util", () => {
  const samplePayload = {
    userId: "usr_1234567890",
    isGuestSandbox: false,
  };

  describe("Access Tokens", () => {
    it("signs and verifies a valid access token payload", () => {
      const token = signAccessToken(samplePayload);
      const decoded = verifyAccessToken(token);

      expect(decoded.userId).toBe(samplePayload.userId);
      expect(decoded.isGuestSandbox).toBe(false);
    });

    it("rejects an access token signed with the refresh secret", () => {
      const refreshToken = signRefreshToken(samplePayload);
      expect(() => verifyAccessToken(refreshToken)).toThrow();
    });

    it("rejects a tampered or expired access token", () => {
      const token = signAccessToken(samplePayload);
      const tampered = `${token.slice(0, -4)}xxxx`;
      expect(() => verifyAccessToken(tampered)).toThrow();

      const expired = jwt.sign(samplePayload, jwtConfig.accessSecret, {
        expiresIn: -10,
      });
      expect(() => verifyAccessToken(expired)).toThrow();
    });
  });

  describe("Refresh Tokens", () => {
    it("signs and verifies a valid refresh token payload", () => {
      const token = signRefreshToken({
        userId: "usr_guest_01",
        isGuestSandbox: true,
      });
      const decoded = verifyRefreshToken(token);

      expect(decoded.userId).toBe("usr_guest_01");
      expect(decoded.isGuestSandbox).toBe(true);
    });

    it("rejects an access token passed into verifyRefreshToken", () => {
      const accessToken = signAccessToken(samplePayload);
      expect(() => verifyRefreshToken(accessToken)).toThrow();
    });
  });

  describe("Token uniqueness (regression BUG-006)", () => {
    it("issues distinct refresh tokens (and hashes) for the same user within the same second", () => {
      const payload = { userId: "usr_same_second", isGuestSandbox: false };
      const first = signRefreshToken(payload);
      const second = signRefreshToken(payload);

      expect(first).not.toBe(second);
      expect(hashToken(first)).not.toBe(hashToken(second));
    });

    it("embeds a unique jti claim in access and refresh tokens", () => {
      const payload = { userId: "usr_jti", isGuestSandbox: false };
      const a1 = verifyAccessToken(signAccessToken(payload)) as unknown as { jti?: string };
      const a2 = verifyAccessToken(signAccessToken(payload)) as unknown as { jti?: string };
      const r1 = verifyRefreshToken(signRefreshToken(payload)) as unknown as { jti?: string };

      expect(a1.jti).toMatch(/^[0-9a-f-]{36}$/);
      expect(a1.jti).not.toBe(a2.jti);
      expect(r1.jti).toMatch(/^[0-9a-f-]{36}$/);
    });
  });

  describe("hashToken (SHA-256)", () => {
    it("produces a deterministic 64-character SHA-256 hex digest", () => {
      const rawToken = "header.payload.signature";
      const hash1 = hashToken(rawToken);
      const hash2 = hashToken(rawToken);

      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/);
      expect(hash1).not.toContain(rawToken);
    });

    it("produces distinct hashes for distinct tokens", () => {
      const tokenA = signRefreshToken({ userId: "usr_1", isGuestSandbox: false });
      const tokenB = signRefreshToken({ userId: "usr_2", isGuestSandbox: false });

      expect(hashToken(tokenA)).not.toBe(hashToken(tokenB));
    });
  });
});
