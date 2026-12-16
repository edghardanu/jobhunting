import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { notFound } from "@/lib/errors";
import { userRoute } from "@/lib/http";

/** Menjalankan ulang pekerjaan yang gagal. */
export const POST = userRoute({ admin: true }, async ({ params }) => {
  const q = schema.queueJobs;
  const [job] = await db
    .update(q)
    .set({ state: "antre", attempts: 0, runAt: new Date(), lastError: null, finishedAt: null })
    .where(and(eq(q.id, params.id), eq(q.state, "gagal")))
    .returning({ id: q.id });
  if (!job) throw notFound("Pekerjaan gagal");
});
