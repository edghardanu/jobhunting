import { eq } from "drizzle-orm";
import { z } from "zod";
import { deleteAccount } from "@/lib/account";
import { db, schema } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { accountSchema } from "@/lib/validation";

export const PATCH = userRoute({}, async ({ req, user }) => {
  const values = await readJson(req, accountSchema);
  if (Object.keys(values).length) {
    await db.update(schema.users).set({ ...values, updatedAt: new Date() }).where(eq(schema.users.id, user.id));
  }
});

export const DELETE = userRoute({ skipConsent: true, perMinute: 5 }, async ({ req, user }) => {
  const { confirm } = await readJson(req, z.object({ confirm: z.string() }));
  if (confirm.trim().toUpperCase() !== "HAPUS") {
    throw new AppError(422, "konfirmasi_salah", "Ketik HAPUS untuk mengonfirmasi.");
  }
  await deleteAccount(user.id);
});
