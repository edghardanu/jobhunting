import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import { userRoute } from "@/lib/http";
import { isScheduled } from "@/lib/jobs/sources";
import { enqueue } from "@/lib/queue/queue";

export const POST = userRoute({ admin: true }, async ({ params }) => {
  const source = await db.query.jobSources.findFirst({ where: eq(schema.jobSources.id, params.id) });
  if (!source) throw notFound("Sumber");
  if (!source.isEnabled || !isScheduled(source.type)) {
    throw new AppError(409, "tidak_bisa_ditarik", "Sumber ini tidak aktif atau tidak ditarik secara terjadwal.");
  }
  await enqueue("sinkron_sumber", { sourceId: source.id });
});
