import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { magicLink } from "better-auth/plugins/magic-link";
import { db, schema } from "../db/client";
import { mailbox, sendEmail } from "../email/transport";
import { env, features, isAdminEmail, secret } from "../env";
import { createId } from "../ids";
import { hitRateLimit } from "../rate-limit";
import { DEFAULT_TIMEZONE, HOUR } from "../time";

const LINK_MINUTES = 15;

function createAuth() {
  return betterAuth({
    appName: "LamarOtomatis",
    baseURL: env.APP_URL,
    secret: secret(),
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    user: {
      additionalFields: {
        timezone: { type: "string", input: false, defaultValue: DEFAULT_TIMEZONE },
        role: { type: "string", input: false, defaultValue: "pelamar" },
        onboardedAt: { type: "date", input: false, required: false },
      },
    },
    account: { encryptOAuthTokens: true },
    socialProviders: features.google
      ? { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! } }
      : {},
    advanced: {
      cookiePrefix: "lamar",
      database: { generateId: () => createId() },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: { ...user, role: isAdminEmail(user.email) ? "admin" : "pelamar" },
          }),
        },
      },
    },
    plugins: [
      magicLink({
        expiresIn: LINK_MINUTES * 60,
        storeToken: "hashed",
        sendMagicLink: async ({ email, url }) => {
          if (!(await hitRateLimit(`magic:${email.toLowerCase()}`, 5, HOUR))) {
            throw new APIError("TOO_MANY_REQUESTS", {
              message: "Terlalu banyak permintaan tautan. Coba lagi dalam satu jam.",
            });
          }
          await sendEmail({
            from: mailbox("LamarOtomatis", env.EMAIL_FROM_ADDRESS),
            to: email,
            subject: "Tautan masuk LamarOtomatis",
            text: [
              "Buka tautan ini untuk masuk ke LamarOtomatis:",
              url,
              "",
              `Tautan berlaku ${LINK_MINUTES} menit dan hanya bisa dipakai sekali.`,
              "Abaikan email ini bila Anda tidak memintanya.",
            ].join("\n"),
          });
        },
      }),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
let instance: Auth | undefined;

/** Dibuat saat pertama dipakai supaya build tidak membutuhkan kunci rahasia. */
export const getAuth = () => (instance ??= createAuth());
