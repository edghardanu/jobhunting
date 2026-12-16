import { hitRateLimit } from "@/lib/rate-limit";
import { AppError } from "@/lib/errors";
import { userRoute } from "@/lib/http";
import { refreshForUser } from "@/lib/jobs/sync";
import { matchUser } from "@/lib/matching/run";
import { HOUR } from "@/lib/time";

export const maxDuration = 60;

/** Tombol "Perbarui lowongan". Dibatasi supaya kuota API agregator tidak habis. */
export const POST = userRoute({ perMinute: 3 }, async ({ req, user }) => {
  if (!(await hitRateLimit(`perbarui:${user.id}`, 4, HOUR))) {
    throw new AppError(429, "terlalu_sering", "Lowongan baru saja diperbarui. Coba lagi dalam satu jam.");
  }
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "127.0.0.1";
  const result = await refreshForUser(user.id, { ip, userAgent: req.headers.get("user-agent") ?? "" });
  return { ...result, recommended: await matchUser(user.id) };
});
