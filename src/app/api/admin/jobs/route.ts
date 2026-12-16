import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { enqueueMatchAll, upsertJobs } from "@/lib/jobs/sync";
import { DAY } from "@/lib/time";
import { adminJobSchema } from "@/lib/validation";

export const POST = userRoute({ admin: true }, async ({ req }) => {
  const { expiresInDays, applyEmail, url, ...job } = await readJson(req, adminJobSchema);
  const source = await db.query.jobSources.findFirst({ where: eq(schema.jobSources.id, "manual") });
  if (!source?.isEnabled) throw new AppError(409, "sumber_nonaktif", "Aktifkan sumber Input admin dulu.");
  const [jobId] = await upsertJobs(source.id, [
    {
      ...job,
      externalId: createId(),
      applyEmail: applyEmail || null,
      url: url || null,
      postedAt: new Date(),
      expiresAt: new Date(Date.now() + expiresInDays * DAY),
    },
  ]);
  const saved = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, jobId), columns: { moderation: true, fraudReasons: true } });
  await enqueueMatchAll();
  return { jobId, moderation: saved?.moderation, fraudReasons: saved?.fraudReasons };
});
