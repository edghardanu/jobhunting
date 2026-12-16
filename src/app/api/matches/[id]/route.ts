import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { adjustWeights } from "@/lib/matching/score";
import { enqueue } from "@/lib/queue/queue";
import { feedbackSchema } from "@/lib/validation";

const STATE = { simpan: "disimpan", batal_simpan: "baru", lewati: "dilewati", tidak_relevan: "tidak_relevan" } as const;

export const PATCH = userRoute({}, async ({ req, user, params }) => {
  const { action, reason } = await readJson(req, feedbackSchema);
  const m = schema.matches;
  const match = await db.query.matches.findFirst({ where: and(eq(m.id, params.id), eq(m.userId, user.id)) });
  if (!match) throw notFound("Rekomendasi");
  if (match.state === "dilamar") throw new AppError(409, "sudah_dilamar", "Lowongan ini sudah Anda lamar.");
  await db
    .update(m)
    .set({ state: STATE[action], feedbackReason: reason ?? match.feedbackReason, updatedAt: new Date() })
    .where(eq(m.id, match.id));

  // Umpan balik memperbaiki bobot skor pengguna ini, lalu rekomendasinya dihitung ulang.
  if (action === "tidak_relevan" && reason) {
    const prefs = await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) });
    await db
      .update(schema.preferences)
      .set({ weights: adjustWeights(prefs?.weights ?? null, reason) })
      .where(eq(schema.preferences.userId, user.id));
    await enqueue("cocokkan", { userId: user.id }, { dedupeKey: `cocokkan:${user.id}:${createId()}` });
  }
});
