import { db, schema } from "./db/client";
import { env } from "./env";
import { createId } from "./ids";

type Fields = Record<string, string | number | boolean | null | undefined>;

/** Log terstruktur satu baris JSON. Jangan masukkan isi CV, surat, atau email. */
export function log(level: "info" | "warn" | "error", event: string, fields: Fields = {}) {
  const line = JSON.stringify({ level, event, at: new Date().toISOString(), ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

/** Mencatat galat ke log, tabel admin, dan Sentry bila diaktifkan. */
export async function reportError(scope: string, error: unknown, detail?: string) {
  const message = error instanceof Error ? error.message : String(error);
  log("error", scope, { message, detail });
  try {
    await db.insert(schema.errorLogs).values({
      id: createId(),
      scope,
      message: message.slice(0, 500),
      detail: detail?.slice(0, 1000),
    });
  } catch {
    // Pencatatan galat tidak boleh menggagalkan proses utama.
  }
  if (env.SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(error, { tags: { scope } });
  }
}
