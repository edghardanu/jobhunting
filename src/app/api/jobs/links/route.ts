import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { createId, sha256 } from "@/lib/ids";
import { upsertJobs } from "@/lib/jobs/sync";
import { enqueue } from "@/lib/queue/queue";
import { jobLinkSchema } from "@/lib/validation";

/**
 * Tautan kiriman pengguna. Isinya ditempel sendiri oleh pengguna: server tidak membuka
 * atau mengambil halaman tautannya, dan lowongannya hanya terlihat oleh pengirimnya.
 */
export const POST = userRoute({ perMinute: 10 }, async ({ req, user }) => {
  const input = await readJson(req, jobLinkSchema);
  const source = await db.query.jobSources.findFirst({ where: eq(schema.jobSources.type, "tautan_pengguna") });
  if (!source?.isEnabled) throw new AppError(503, "sumber_nonaktif", "Tambah lowongan dari tautan sedang dimatikan.");
  const [jobId] = await upsertJobs(
    source.id,
    [{ externalId: `${user.id}:${sha256(input.url).slice(0, 32)}`, ...input }],
    user.id,
  );
  if (!jobId) throw new AppError(422, "data_tidak_valid", "Data lowongan belum lengkap.");
  await enqueue("cocokkan", { userId: user.id }, { dedupeKey: `cocokkan:${user.id}:${createId()}` });
  return { jobId };
});
