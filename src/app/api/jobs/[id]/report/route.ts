import { and, count, eq, isNull, or } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { reportSchema } from "@/lib/validation";

/** Sejumlah ini laporan dari pengguna berbeda memblokir lowongan sampai admin meninjau. */
const BLOCK_AFTER = 3;

export const POST = userRoute({ perMinute: 10 }, async ({ req, user, params }) => {
  const { reason, note } = await readJson(req, reportSchema);
  const j = schema.jobs;
  const job = await db.query.jobs.findFirst({
    where: and(eq(j.id, params.id), or(isNull(j.ownerUserId), eq(j.ownerUserId, user.id))),
    columns: { id: true },
  });
  if (!job) throw notFound("Lowongan");
  const r = schema.jobReports;
  await db
    .insert(r)
    .values({ id: createId(), jobId: job.id, userId: user.id, reason, note })
    .onConflictDoUpdate({ target: [r.jobId, r.userId], set: { reason, note, resolvedAt: null } });
  await db
    .update(schema.matches)
    .set({ state: "tidak_relevan", updatedAt: new Date() })
    .where(
      and(eq(schema.matches.userId, user.id), eq(schema.matches.jobId, job.id), or(eq(schema.matches.state, "baru"), eq(schema.matches.state, "disimpan"))),
    );
  const [{ total }] = await db.select({ total: count() }).from(r).where(and(eq(r.jobId, job.id), isNull(r.resolvedAt)));
  if (total >= BLOCK_AFTER) {
    // Keputusan admin yang sudah membuka lowongan tidak ditimpa otomatis.
    await db
      .update(j)
      .set({ moderation: "diblokir", fraudReasons: [`Dilaporkan ${total} pengguna`] })
      .where(and(eq(j.id, job.id), eq(j.moderation, "aktif")));
  }
});
