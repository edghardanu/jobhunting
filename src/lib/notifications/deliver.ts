import { and, eq, inArray, lte } from "drizzle-orm";
import { ensureLetter } from "../applications/service";
import { db, schema } from "../db/client";
import { reportError } from "../log";
import { getBot } from "../telegram/bot";
import { digestMessage, eventMessage, letterMessage } from "../telegram/messages";
import { isUnreachable, sendBotMessage } from "../telegram/transport";
import { DEFAULT_TIMEZONE } from "../time";

async function loadContext(eventId: string) {
  const [row] = await db
    .select({ event: schema.applicationEvents, application: schema.applications, job: schema.jobs })
    .from(schema.applicationEvents)
    .innerJoin(schema.applications, eq(schema.applications.id, schema.applicationEvents.applicationId))
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .where(eq(schema.applicationEvents.id, eventId));
  return row;
}

/** Permintaan persetujuan yang sudah dijawab di web selama jam tenang tidak perlu ditanyakan lagi. */
const isSettled = ({ event, application }: NonNullable<Awaited<ReturnType<typeof loadContext>>>) =>
  event.kind === "status" && event.status === "menunggu_persetujuan" && application.status !== "menunggu_persetujuan";

/**
 * Mengirim satu notifikasi. Klaim atomik menjamin satu notifikasi paling banyak terkirim
 * sekali, walau antreannya dijalankan beberapa proses.
 */
export async function deliverNotification(notificationId: string, isLast: boolean) {
  const n = schema.notifications;
  const notification = await db.query.notifications.findFirst({ where: eq(n.id, notificationId) });
  if (!notification || notification.state !== "menunggu") return;
  const { userId } = notification;

  const [user, prefs, link] = await Promise.all([
    db.query.users.findFirst({ where: eq(schema.users.id, userId) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) }),
    db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, userId) }),
  ]);
  if (!link?.isActive) {
    // Tetap terlihat di web. Banner "Notifikasi berhenti" mengajak menghubungkan lagi.
    await db.update(n).set({ state: "dilewati" }).where(and(eq(n.id, notificationId), eq(n.state, "menunggu")));
    return;
  }

  const scope = prefs?.dailyDigest
    ? and(eq(n.userId, userId), eq(n.state, "menunggu"), lte(n.deliverAt, new Date()))
    : and(eq(n.id, notificationId), eq(n.state, "menunggu"));
  const claimed = await db
    .update(n)
    .set({ state: "mengirim", attempts: notification.attempts + 1 })
    .where(scope)
    .returning({ id: n.id, eventId: n.eventId });
  if (!claimed.length) return;
  const ids = claimed.map((c) => c.id);

  try {
    const bot = getBot();
    const rows = (await Promise.all(claimed.map((c) => loadContext(c.eventId)))).filter((r) => r !== undefined && !isSettled(r));
    if (rows.length > 1) {
      await sendBotMessage(bot, link.chatId, digestMessage(rows));
    } else if (rows[0]) {
      const { event, application, job } = rows[0];
      const match = await db.query.matches.findFirst({
        where: and(eq(schema.matches.userId, userId), eq(schema.matches.jobId, job.id)),
      });
      await sendBotMessage(bot, link.chatId, eventMessage(event, application, job, match, user?.timezone ?? DEFAULT_TIMEZONE));
      if (event.kind === "status" && event.status === "antre" && application.mode === "terbantu") {
        const letter = await ensureLetter(application.id);
        await sendBotMessage(bot, link.chatId, letterMessage(application, job, letter)).catch((error) =>
          reportError("telegram.surat", error),
        );
      }
    }
    await db
      .update(n)
      .set(rows.length ? { state: "terkirim", sentAt: new Date(), lastError: null } : { state: "dilewati" })
      .where(inArray(n.id, ids));
  } catch (error) {
    const lastError = error instanceof Error ? error.message.slice(0, 300) : "Gagal";
    if (isUnreachable(error)) {
      await db.update(schema.telegramLinks).set({ isActive: false }).where(eq(schema.telegramLinks.userId, userId));
      await db.update(n).set({ state: "gagal", lastError }).where(inArray(n.id, ids));
      return;
    }
    await db
      .update(n)
      .set({ state: isLast ? "gagal" : "menunggu", lastError })
      .where(inArray(n.id, ids));
    throw error;
  }
}
