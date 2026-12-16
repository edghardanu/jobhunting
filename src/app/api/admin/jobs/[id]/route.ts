import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db/client";
import { notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";

const body = z.object({ action: z.enum(["blokir", "buka", "tutup", "abaikan_laporan"]) });

export const PATCH = userRoute({ admin: true }, async ({ req, params }) => {
  const { action } = await readJson(req, body);
  const j = schema.jobs;
  const job = await db.query.jobs.findFirst({ where: eq(j.id, params.id), columns: { id: true } });
  if (!job) throw notFound("Lowongan");
  if (action !== "abaikan_laporan") {
    const set = {
      blokir: { moderation: "diblokir" as const },
      buka: { moderation: "dibuka_admin" as const, closedAt: null },
      tutup: { closedAt: new Date() },
    }[action];
    await db.update(j).set({ ...set, updatedAt: new Date() }).where(eq(j.id, job.id));
  }
  if (action === "blokir" || action === "tutup") {
    const m = schema.matches;
    await db
      .update(m)
      .set({ state: "kedaluwarsa", updatedAt: new Date() })
      .where(and(eq(m.jobId, job.id), inArray(m.state, ["baru", "disimpan"])));
  }
  const r = schema.jobReports;
  await db.update(r).set({ resolvedAt: new Date() }).where(and(eq(r.jobId, job.id), isNull(r.resolvedAt)));
});
