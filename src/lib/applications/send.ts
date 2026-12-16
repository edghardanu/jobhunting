import { and, eq, lt, or, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { withTx } from "../db/tx";
import { mailbox, sendEmail } from "../email/transport";
import { env } from "../env";
import { sha256 } from "../ids";
import { log } from "../log";
import { Postpone, STUCK_AFTER } from "../queue/queue";
import { PDF_MIME, storage } from "../storage";
import { DAY, localDay, nextLocalHour } from "../time";
import { partnerFor } from "./partners";
import { changeStatus, ensureLetter, recordEvent } from "./service";

const SEND_HOUR = 8;

/**
 * Mengambil hak kirim dalam satu pernyataan SQL: status masih antre, tidak sedang dijeda,
 * dan kuota hari ini belum habis. Dua proses tidak mungkin sama-sama lolos.
 */
async function claimSend(id: string, userId: string, day: string) {
  const a = schema.applications;
  const [row] = await db
    .update(a)
    .set({ sendState: "mengirim", sendDay: day, sendAttempts: sql`${a.sendAttempts} + 1`, updatedAt: new Date() })
    .where(
      and(
        eq(a.id, id),
        eq(a.status, "antre"),
        // Pengiriman yang macet boleh diambil alih. Kunci idempotensi mencegah email ganda.
        or(
          eq(a.sendState, "menunggu"),
          and(eq(a.sendState, "mengirim"), lt(a.updatedAt, new Date(Date.now() - STUCK_AFTER))),
        ),
        sql`exists (
          select 1 from preferences p
          where p.user_id = ${userId} and p.paused_at is null
            and (select count(*) from applications o
                 where o.user_id = ${userId} and o.send_day = ${day} and o.id <> ${id}) < p.daily_limit
        )`,
      ),
    )
    .returning();
  return row;
}

export async function sendApplication(applicationId: string, isLast: boolean) {
  const a = schema.applications;
  const application = await db.query.applications.findFirst({ where: eq(a.id, applicationId) });
  if (!application || application.status !== "antre" || application.mode === "terbantu") return;

  const [job, user, prefs, profile, resume] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, application.jobId) }),
    db.query.users.findFirst({ where: eq(schema.users.id, application.userId) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, application.userId) }),
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, application.userId) }),
    application.resumeId
      ? db.query.resumes.findFirst({ where: eq(schema.resumes.id, application.resumeId) })
      : undefined,
  ]);
  if (!job || !user || !prefs || !profile || !resume) throw new Error("Data lamaran tidak lengkap");
  if (prefs.pausedAt) return; // Diantrekan lagi saat pengguna menekan Lanjutkan.

  if (job.moderation === "diblokir" || job.closedAt || job.expiresAt <= new Date()) {
    await changeStatus(application, {
      to: "dibatalkan",
      detail:
        job.moderation === "diblokir"
          ? "Lowongan diblokir karena mencurigakan"
          : "Lowongan sudah ditutup sebelum lamaran dikirim",
      source: "sistem",
    });
    return;
  }

  const letter = await ensureLetter(applicationId);
  const today = localDay(new Date(), user.timezone);
  const claimed = await claimSend(applicationId, application.userId, today);
  if (!claimed) {
    const [fresh, current] = await Promise.all([
      db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) }),
      db.query.applications.findFirst({ where: eq(a.id, applicationId) }),
    ]);
    if (fresh?.pausedAt || current?.status !== "antre" || current.sendState === "mengirim") return;
    log("info", "lamaran.batas_harian", { applicationId });
    throw new Postpone(nextLocalHour(new Date(), SEND_HOUR, user.timezone));
  }

  try {
    // Surat dibaca dari baris yang diklaim: pengguna bisa saja baru mengeditnya.
    const body = claimed.coverLetter ?? letter;
    const pdf = await storage().read(resume.storageKey);
    const digest = sha256(pdf);
    if (resume.sha256 && digest !== resume.sha256) throw new Error("Berkas CV berubah sejak diunggah");

    const subject =
      job.language === "en"
        ? `Application for ${job.title} - ${profile.fullName}`
        : `Lamaran ${job.title} - ${profile.fullName}`;
    const attachmentName = `CV ${profile.fullName.replace(/[^\p{L}\p{N} ]/gu, "").trim() || "Pelamar"}.pdf`;
    let reference: string;
    if (application.mode === "api") {
      const partner = partnerFor(job.sourceId);
      if (!partner) throw new Error("Mitra untuk lowongan ini belum terdaftar");
      reference = (await partner.submit({ application: claimed, job, letter: body, resume: pdf })).reference;
    } else {
      const sent = await sendEmail({
        from: mailbox(`${profile.fullName} via LamarOtomatis`, env.EMAIL_FROM_ADDRESS),
        to: job.applyTarget,
        replyTo: `${application.replyAlias}@${env.EMAIL_REPLY_DOMAIN}`,
        subject,
        text: body,
        attachments: [{ filename: attachmentName, content: pdf, contentType: PDF_MIME }],
        idempotencyKey: `${application.id}-${application.sendRound}`,
      });
      reference = sent.id;
    }
    await changeStatus(application, {
      to: "terkirim",
      detail: application.mode === "api" ? "Terkirim lewat sistem mitra" : "Terkirim via email",
      source: "sistem",
      set: {
        sentAt: new Date(),
        sendState: "terkirim",
        sendError: null,
        providerMessageId: reference,
        sentTo: job.applyTarget,
        sentSubject: subject,
        sentBody: body,
        sentResumeName: attachmentName,
        sentResumeSha256: digest,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 300) : "Gagal";
    if (isLast) {
      await changeStatus(application, {
        to: "gagal",
        detail: "Lamaran tidak terkirim setelah beberapa kali dicoba",
        source: "sistem",
        // Hari kirim dikosongkan supaya kegagalan tidak memakan kuota.
        set: { sendState: "gagal", sendDay: null, sendError: message },
      });
      log("error", "lamaran.gagal", { applicationId, message });
      return;
    }
    await db
      .update(a)
      .set({ sendState: "menunggu", sendDay: null, sendError: message })
      .where(and(eq(a.id, applicationId), eq(a.status, "antre")));
    throw error;
  }
}

/** Email terpental setelah dikirim: jujur ditandai gagal, bukan dibiarkan "Terkirim". */
export async function handleBounce(providerMessageId: string, reason: string) {
  const application = await db.query.applications.findFirst({
    where: eq(schema.applications.providerMessageId, providerMessageId),
  });
  if (!application || application.status !== "terkirim") return;
  await changeStatus(application, {
    to: "gagal",
    detail: "Email ditolak oleh server penerima",
    source: "sistem",
    set: { sendState: "gagal", sendError: reason.slice(0, 300) },
  });
}

const REMINDER_AFTER = 14 * DAY;

/** Tidak ada kabar 14 hari: pengingat sekali, status tetap "Terkirim". */
export async function remindSilentApplications(now: Date) {
  const a = schema.applications;
  const rows = await db
    .select()
    .from(a)
    .where(
      and(
        eq(a.status, "terkirim"),
        sql`${a.sentAt} <= ${now.getTime() - REMINDER_AFTER}`,
        sql`not exists (select 1 from application_events e where e.application_id = ${a.id} and e.kind = 'pengingat')`,
      ),
    )
    .limit(200);
  for (const application of rows) {
    await withTx((tx) =>
      recordEvent(tx, {
        application,
        kind: "pengingat",
        status: "terkirim",
        detail: "Belum ada kabar selama 14 hari. Ini belum tentu ditolak, dan Anda bisa menanyakannya ke perusahaan.",
        source: "sistem",
      }),
    );
  }
  return rows.length;
}
