import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => v?.trim() || undefined);

const schema = z.object({
  APP_URL: z.string().url().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: optional,
  CRON_SECRET: optional,
  LOCAL_MODE: optional,
  ADMIN_EMAILS: optional,
  CONTACT_EMAIL: optional,
  TURSO_DATABASE_URL: z.string().default("file:./data/local.db"),
  TURSO_AUTH_TOKEN: optional,
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  S3_ENDPOINT: optional,
  S3_REGION: z.string().default("auto"),
  S3_BUCKET: optional,
  S3_ACCESS_KEY_ID: optional,
  S3_SECRET_ACCESS_KEY: optional,
  S3_SSE: optional,
  CLAMAV_HOST: optional,
  CLAMAV_PORT: z.coerce.number().default(3310),
  RESEND_API_KEY: optional,
  RESEND_WEBHOOK_SECRET: optional,
  EMAIL_FROM_ADDRESS: z.string().default("lamaran@example.com"),
  EMAIL_REPLY_DOMAIN: z.string().default("balas.example.com"),
  TELEGRAM_BOT_TOKEN: optional,
  TELEGRAM_BOT_USERNAME: optional,
  TELEGRAM_WEBHOOK_SECRET: optional,
  AI_PROVIDER: optional,
  ANTHROPIC_API_KEY: optional,
  AI_MODEL: z.string().default("claude-opus-5-5"),
  AI_DAILY_LIMIT: z.coerce.number().default(40),
  VOYAGE_API_KEY: optional,
  JOOBLE_API_KEY: optional,
  APIFY_API_TOKEN: optional,
  JOBSTREET_SEARCH_URLS: optional,
  CAREERJET_API_KEY: optional,
  SENTRY_DSN: optional,
});

// Nilai kosong di .env dianggap tidak diisi supaya nilai bawaan berlaku.
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
export const env = schema.parse(raw);

const host = new URL(env.APP_URL).hostname;
const isLocalHost = host === "localhost" || host === "127.0.0.1";

/** Adaptor lokal hanya boleh aktif di komputer sendiri. */
export const localMode = env.LOCAL_MODE === "true" && isLocalHost;

export const features = {
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  objectStorage: Boolean(env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY),
  email: Boolean(env.RESEND_API_KEY),
  telegram: Boolean(env.TELEGRAM_BOT_TOKEN),
  ai: env.AI_PROVIDER === "anthropic" || (env.AI_PROVIDER !== "local" && Boolean(env.ANTHROPIC_API_KEY)),
  clamav: Boolean(env.CLAMAV_HOST),
};

export function secret() {
  if (env.BETTER_AUTH_SECRET && env.BETTER_AUTH_SECRET.length >= 32) return env.BETTER_AUTH_SECRET;
  throw new Error("BETTER_AUTH_SECRET belum diisi (minimal 32 karakter). Jalankan: npm run setup");
}

export function isAdminEmail(email: string) {
  return (env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}
