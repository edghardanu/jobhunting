import { eq } from "drizzle-orm";
import { setPaused } from "@/lib/applications/service";
import { activeConsents } from "@/lib/consent";
import { db, schema } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { enqueue } from "@/lib/queue/queue";
import { automationSchema, preferenceDraftSchema, preferenceSchema } from "@/lib/validation";

export const GET = userRoute({}, async ({ user }) => ({
  preferences: (await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) })) ?? null,
}));

export const PUT = userRoute({ perMinute: 60 }, async ({ req, user }) => {
  const draft = req.nextUrl.searchParams.get("draf") === "1";
  const input = await readJson(req, draft ? preferenceDraftSchema : preferenceSchema);
  // Draf bisa tersimpan saat gaji maksimum belum selesai diketik.
  const values = {
    ...input,
    salaryMax: Math.max(input.salaryMin, input.salaryMax),
    updatedAt: new Date(),
    ...(draft ? {} : { completedAt: new Date() }),
  };
  await db
    .insert(schema.preferences)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: schema.preferences.userId, set: values });
  if (draft) return;
  await db.update(schema.profiles).set({ embedding: null, embeddingModel: null }).where(eq(schema.profiles.userId, user.id));
  await enqueue("cocokkan", { userId: user.id }, { dedupeKey: `cocokkan:${user.id}:${createId()}` });
});

/** Mode otomatis, batas harian, jeda, dan pengaturan notifikasi. */
export const PATCH = userRoute({}, async ({ req, user }) => {
  const { paused, ...values } = await readJson(req, automationSchema);
  const current = await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) });
  if (!current) throw new AppError(409, "preferensi_kosong", "Isi preferensi dulu.");
  if (values.applyMode === "otomatis" && !(await activeConsents(user.id)).has("lamar_otomatis")) {
    throw new AppError(409, "perlu_persetujuan_otomatis", "Setujui lamar otomatis dulu sebelum mengaktifkannya.");
  }
  if (Object.keys(values).length) {
    await db
      .update(schema.preferences)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(schema.preferences.userId, user.id));
  }
  if (paused !== undefined && paused !== Boolean(current.pausedAt)) await setPaused(user.id, paused);
  else if (values.applyMode && values.applyMode !== current.applyMode) {
    await enqueue("cocokkan", { userId: user.id }, { dedupeKey: `cocokkan:${user.id}:${createId()}` });
  }
});
