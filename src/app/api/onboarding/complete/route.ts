import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { AppError } from "@/lib/errors";
import { userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { enqueue } from "@/lib/queue/queue";

export const POST = userRoute({}, async ({ user }) => {
  const [profile, prefs] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, user.id) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) }),
  ]);
  if (!profile?.confirmedAt) throw new AppError(409, "profil_belum_lengkap", "Periksa dan simpan profil Anda dulu.");
  if (!prefs?.completedAt) throw new AppError(409, "preferensi_kosong", "Isi preferensi dulu.");
  await db.update(schema.users).set({ onboardedAt: user.onboardedAt ?? new Date() }).where(eq(schema.users.id, user.id));
  await enqueue("cocokkan", { userId: user.id }, { dedupeKey: `cocokkan:${user.id}:${createId()}` });
});
