import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { AppError, notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { enqueueMatchAll } from "@/lib/jobs/sync";
import { sourceSchema } from "@/lib/validation";

export const PATCH = userRoute({ admin: true }, async ({ req, params }) => {
  const input = await readJson(req, sourceSchema);
  const s = schema.jobSources;
  const source = await db.query.jobSources.findFirst({ where: eq(s.id, params.id) });
  if (!source) throw notFound("Sumber");
  const permissionRef = input.permissionRef ?? source.permissionRef ?? "";
  const isEnabled = input.isEnabled ?? source.isEnabled;
  if (isEnabled && !permissionRef.trim()) {
    throw new AppError(422, "perlu_izin", "Isi catatan izin sebelum mengaktifkan sumber ini.", {
      permissionRef: "Catatan izin wajib untuk sumber aktif.",
    });
  }
  if (isEnabled && source.type === "kemitraan") {
    throw new AppError(409, "belum_ada_integrasi", "Sumber ini menunggu perjanjian dan API resmi dari mitra.");
  }
  await db.update(s).set({ ...input, permissionRef, isEnabled }).where(eq(s.id, source.id));
  if (isEnabled !== source.isEnabled) await enqueueMatchAll();
});
