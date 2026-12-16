import { sql } from "drizzle-orm";
import { db, schema } from "./db/client";
import { AppError } from "./errors";

/** Jendela tetap berbasis database, sehingga berlaku di semua instance. */
export async function hitRateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const t = schema.rateLimits;
  const [row] = await db
    .insert(t)
    .values({ key, count: 1, resetAt: new Date(now + windowMs) })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        count: sql`case when ${t.resetAt} <= ${now} then 1 else ${t.count} + 1 end`,
        resetAt: sql`case when ${t.resetAt} <= ${now} then ${now + windowMs} else ${t.resetAt} end`,
      },
    })
    .returning({ count: t.count });
  return row.count <= max;
}

export async function enforceRateLimit(key: string, max: number, windowMs: number) {
  if (!(await hitRateLimit(key, max, windowMs))) {
    throw new AppError(429, "terlalu_sering", "Terlalu banyak permintaan. Coba lagi sebentar lagi.");
  }
}
