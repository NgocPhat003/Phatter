import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

// Public development fallbacks — rejected at boot when NODE_ENV=production
export const DEFAULT_JWT_SECRET = "super-secret-access-key-change-in-production";
export const DEFAULT_JWT_REFRESH_SECRET = "super-secret-refresh-key-change-in-production";
const MIN_PRODUCTION_SECRET_LENGTH = 32;

export const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  // Comma-separated exact origins trusted in addition to CLIENT_ORIGIN (e.g. Vercel previews)
  CORS_EXTRA_ORIGINS: z.string().optional().default(""),
  // Explicit opt-in for the mock social-login endpoint (always enabled outside production)
  ENABLE_MOCK_OAUTH: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((v) => v === "true"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // JWT Secrets (with safe fallback for local dev)
  JWT_SECRET: z
    .string()
    .default(DEFAULT_JWT_SECRET),
  JWT_REFRESH_SECRET: z
    .string()
    .default(DEFAULT_JWT_REFRESH_SECRET),

  // Cloudinary Config (Optional in local dev)
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),

  // OAuth Credentials (Optional)
  GITHUB_CLIENT_ID: z.string().optional().default(""),
  GITHUB_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
});

/**
 * Production hardening: refuse to boot with the public fallback JWT secrets
 * or with secrets too short to resist brute force.
 */
export const productionEnvSchema = envSchema.superRefine((cfg, ctx) => {
  if (cfg.NODE_ENV !== "production") return;

  const checks = [
    { key: "JWT_SECRET", value: cfg.JWT_SECRET, fallback: DEFAULT_JWT_SECRET },
    { key: "JWT_REFRESH_SECRET", value: cfg.JWT_REFRESH_SECRET, fallback: DEFAULT_JWT_REFRESH_SECRET },
  ] as const;

  for (const { key, value, fallback } of checks) {
    if (value === fallback || value.length < MIN_PRODUCTION_SECRET_LENGTH) {
      ctx.addIssue({
        code: "custom",
        path: [key],
        message: `${key} must be set to a unique value of at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production`,
      });
    }
  }

  if (cfg.JWT_SECRET === cfg.JWT_REFRESH_SECRET) {
    ctx.addIssue({
      code: "custom",
      path: ["JWT_REFRESH_SECRET"],
      message: "JWT_REFRESH_SECRET must differ from JWT_SECRET",
    });
  }
});

export type Env = z.infer<typeof envSchema>;

const parseEnv = (): Env => {
  const result = productionEnvSchema.safeParse(process.env);

  if (!result.success) {
    console.error("❌ [Config]: Fatal error - Invalid environment configuration:");
    result.error.issues.forEach((issue) => {
      console.error(`  - ${issue.path.join(".") || "root"}: ${issue.message}`);
    });
    process.exit(1);
  }

  return result.data;
};

export const env = parseEnv();

