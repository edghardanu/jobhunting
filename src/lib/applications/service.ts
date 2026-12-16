import { and, eq, isNull } from "drizzle-orm";
import {
  canTransition,
  type ApplicationStatus,
  type ApplyMode,
  type EventKind,
  type EventSource,
} from "../constants/status";
import { db, schema } from "../db/client";
import type { EventMeta } from "../db/schema";
import { withTx, type Tx } from "../db/tx";
import { AppError, notFound } from "../errors";
import { createCode, createId } from "../ids";
import { enqueue } from "../queue/queue";
import { DEFAULT_TIMEZONE, notificationTime } from "../time";
import { buildAnswers } from "./answers";
import { writeLetter } from "./letter";
import { partnerFor } from "./partners";

export type Application = typeof schema.applications.$inferSelect;
export type Job = typeof schema.jobs.$inferSelect;

/** Mode melamar yang benar-benar tersedia untuk sebuah lowongan (PRD 2.2). */
export function resolveMode(job: Pick<Job, "applyMethod" | "sourceId">): ApplyMode {
  if (job.applyMethod === "email") return "email";
  if (job.applyMethod === "api" && partnerFor(job.sourceId)) return "api";
  return "terbantu";
}

type EventInput = {
  application: Pick<Application, "id" | "userId">;
  kind?: EventKind;
  status: ApplicationStatus;
  detail: string;
  source: EventSource;
  confidence?: number;
  meta?: EventMeta;
  /** Pesan bot yang sedang dibuka sudah menampilkan perubahan ini. */
  shownInTelegram?: boolean;
};

/**
 * Mencatat peristiwa dan tepat satu notifikasi dalam transaksi yang sama dengan
 * perubahan statusnya, sehingga tidak ada kabar yang hilang atau ganda.
 */
export async function recordEvent(tx: Tx, input: EventInput) {
  const { application } = input;
  const eventId = createId();
  const now = new Date();
  await tx.insert(schema.applicationEvents).values({
    id: eventId,
    applicationId: application.id,
    kind: input.kind ?? "status",
    status: input.status,
    detail: input.detail,
    source: input.source,
    confidence: input.confidence,
    meta: input.meta,
    createdAt: now,
  });
  const user = await tx.query.users.findFirst({ where: eq(schema.users.id, application.userId) });
  const prefs = await tx.query.preferences.findFirst({ where: eq(schema.preferences.userId, application.userId) });
  const deliverAt = notificationTime(now, {
    timeZone: user?.timezone ?? DEFAULT_TIMEZONE,
    quietHours: prefs?.quietHours ?? true,
    dailyDigest: prefs?.dailyDigest ?? false,
  });
  const notificationId = createId();
  await tx.insert(schema.notifications).values({
    id: notificationId,
    userId: application.userId,
    eventId,
    deliverAt,
    ...(input.shownInTelegram ? { state: "terkirim" as const, sentAt: now } : {}),
  });
  if (!input.shownInTelegram) {
    await enqueue("kirim_notifikasi", { notificationId }, { tx, runAt: deliverAt, dedupeKey: `notif:${notificationId}` });
  }
  return eventId;
}

type ChangeInput = {
  to: ApplicationStatus;
  detail: string;
  source: EventSource;
  set?: Partial<typeof schema.applications.$inferInsert>;
  confidence?: number;
  meta?: EventMeta;
  shownInTelegram?: boolean;
  after?: (tx: Tx) => Promise<void>;
};

/** Satu-satunya jalan untuk mengubah status lamaran. */
export async function changeStatus(application: Pick<Application, "id" | "userId">, change: ChangeInput) {
  return withTx(async (tx) => {
    const a = schema.applications;
    const current = await tx.query.applications.findFirst({
      where: and(eq(a.id, application.id), eq(a.userId, application.userId)),
    });
    if (!current) throw notFound("Lamaran");
    if (!canTransition(current.status, change.to)) {
      throw new AppError(409, "status_berubah", "Status lamaran sudah berubah. Muat ulang untuk melihat yang terbaru.");
    }
    const [updated] = await tx
      .update(a)
      .set({ ...change.set, status: change.to, updatedAt: new Date() })
      .where(and(eq(a.id, current.id), eq(a.status, current.status)))
      .returning();
    await recordEvent(tx, {
      application: updated,
      status: change.to,
      detail: change.detail,
      source: change.source,
      confidence: change.confidence,
      meta: change.meta,
      shownInTelegram: change.shownInTelegram,
    });
    await change.after?.(tx);
    return updated;
  });
}

export async function getOwnedApplication(userId: string, id: string) {
  const application = await db.query.applications.findFirst({
    where: and(eq(schema.applications.id, id), eq(schema.applications.userId, userId)),
  });
  if (!application) throw notFound("Lamaran");
  return application;
}

const APPROVED_DETAIL: Record<ApplyMode, string> = {
  email: "Disetujui, menunggu giliran dikirim lewat email",
  api: "Disetujui, menunggu giliran dikirim ke mitra",
  terbantu: "Surat dan jawaban disiapkan. Kirim lamaran di situs asal",
};

const enqueueAfterApproval = (tx: Tx, id: string, mode: ApplyMode, round: number) =>
  mode === "terbantu"
    ? enqueue("siapkan_lamaran", { applicationId: id }, { tx, dedupeKey: `siapkan:${id}` })
    : enqueue("kirim_lamaran", { applicationId: id }, { tx, dedupeKey: `kirim:${id}:${round}` });

async function setMatchState(tx: Tx, userId: string, jobId: string, state: "dilamar" | "dilewati") {
  await tx
    .update(schema.matches)
    .set({ state, updatedAt: new Date() })
    .where(and(eq(schema.matches.userId, userId), eq(schema.matches.jobId, jobId)));
}

/**
 * Membuat lamaran. approvedBy null berarti menunggu persetujuan dan tidak mengirim apa pun.
 * Indeks unik (user_id, job_id) menjamin satu lamaran per lowongan (F-32).
 */
export async function createApplication(input: {
  userId: string;
  jobId: string;
  approvedBy: "pengguna" | "otomatis" | null;
  shownInTelegram?: boolean;
}): Promise<{ application: Application; isNew: boolean }> {
  const { userId, jobId, approvedBy } = input;
  const [job, profile, prefs, resume] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, jobId) }),
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, userId) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) }),
    db.query.resumes.findFirst({
      where: and(
        eq(schema.resumes.userId, userId),
        eq(schema.resumes.isActive, true),
        isNull(schema.resumes.archivedAt),
      ),
    }),
  ]);
  if (!job || (job.ownerUserId && job.ownerUserId !== userId)) throw notFound("Lowongan");
  if (job.moderation === "diblokir") {
    throw new AppError(409, "lowongan_diblokir", "Lowongan ini diblokir karena mencurigakan.");
  }
  if (job.closedAt || job.expiresAt <= new Date()) {
    throw new AppError(409, "lowongan_tutup", "Lowongan ini sudah ditutup.");
  }
  if (!profile?.confirmedAt || !prefs?.completedAt) {
    throw new AppError(409, "profil_belum_lengkap", "Lengkapi profil dan preferensi sebelum melamar.");
  }
  if (!resume) throw new AppError(409, "perlu_cv", "Unggah CV dulu sebelum melamar.");
  const mode = resolveMode(job);

  const result = await withTx(async (tx) => {
    const id = createId();
    const status: ApplicationStatus = approvedBy ? "antre" : "menunggu_persetujuan";
    const [created] = await tx
      .insert(schema.applications)
      .values({
        id,
        code: createCode(),
        userId,
        jobId,
        resumeId: resume.id,
        mode,
        status,
        answers: buildAnswers(profile, prefs),
        replyAlias: `lamaran-${createId()}`,
        approvedAt: approvedBy ? new Date() : null,
        approvedBy,
      })
      .onConflictDoNothing({ target: [schema.applications.userId, schema.applications.jobId] })
      .returning();
    if (!created) {
      const existing = await tx.query.applications.findFirst({
        where: and(eq(schema.applications.userId, userId), eq(schema.applications.jobId, jobId)),
      });
      return { application: existing!, isNew: false };
    }
    await recordEvent(tx, {
      application: created,
      status,
      detail: approvedBy ? APPROVED_DETAIL[mode] : "Lowongan baru yang cocok, menunggu keputusan Anda",
      source: approvedBy === "pengguna" ? "pengguna" : "sistem",
      shownInTelegram: input.shownInTelegram,
    });
    if (approvedBy) {
      await setMatchState(tx, userId, jobId, "dilamar");
      await enqueueAfterApproval(tx, id, mode, 1);
    }
    return { application: created, isNew: true };
  });

  if (!result.isNew && approvedBy === "pengguna" && result.application.status === "menunggu_persetujuan") {
    return {
      application: await approveApplication(userId, result.application.id, input.shownInTelegram),
      isNew: false,
    };
  }
  return result;
}

export async function approveApplication(userId: string, id: string, shownInTelegram = false) {
  const application = await getOwnedApplication(userId, id);
  const job = await db.query.jobs.findFirst({ where: eq(schema.jobs.id, application.jobId) });
  if (!job || job.moderation === "diblokir" || job.closedAt || job.expiresAt <= new Date()) {
    throw new AppError(409, "lowongan_tutup", "Lowongan ini sudah ditutup atau diblokir.");
  }
  return changeStatus(application, {
    to: "antre",
    detail: APPROVED_DETAIL[application.mode],
    source: "pengguna",
    set: { approvedAt: new Date(), approvedBy: "pengguna" },
    shownInTelegram,
    after: async (tx) => {
      await setMatchState(tx, userId, application.jobId, "dilamar");
      await enqueueAfterApproval(tx, application.id, application.mode, application.sendRound);
    },
  });
}

export async function cancelApplication(userId: string, id: string, shownInTelegram = false) {
  const application = await getOwnedApplication(userId, id);
  if (application.sendState === "mengirim") {
    throw new AppError(409, "sedang_dikirim", "Lamaran sedang dikirim dan tidak bisa dibatalkan.");
  }
  const skipped = application.status === "menunggu_persetujuan";
  return changeStatus(application, {
    to: "dibatalkan",
    detail: skipped ? "Anda melewati lowongan ini" : "Anda membatalkan lamaran ini",
    source: "pengguna",
    shownInTelegram,
    after: (tx) => setMatchState(tx, userId, application.jobId, "dilewati"),
  });
}

/** Mode C: baru ditandai terkirim setelah pengguna mengonfirmasi. */
export async function confirmAssistedSent(userId: string, id: string, shownInTelegram = false) {
  const application = await getOwnedApplication(userId, id);
  if (application.mode !== "terbantu") {
    throw new AppError(409, "bukan_terbantu", "Lamaran ini dikirim oleh sistem.");
  }
  const resume = application.resumeId
    ? await db.query.resumes.findFirst({ where: eq(schema.resumes.id, application.resumeId) })
    : undefined;
  return changeStatus(application, {
    to: "terkirim",
    detail: "Anda mengirim lamaran di situs asal",
    source: "pengguna",
    set: {
      sentAt: new Date(),
      sendState: "terkirim",
      sentBody: application.coverLetter,
      sentResumeName: resume?.fileName,
      sentResumeSha256: resume?.sha256,
    },
    shownInTelegram,
  });
}

export async function retryApplication(userId: string, id: string) {
  const application = await getOwnedApplication(userId, id);
  const round = application.sendRound + 1;
  return changeStatus(application, {
    to: "antre",
    detail: "Anda meminta kirim ulang",
    source: "pengguna",
    set: {
      sendRound: round,
      sendAttempts: 0,
      sendState: "menunggu",
      sendDay: null,
      sendError: null,
      providerMessageId: null,
    },
    after: (tx) => enqueueAfterApproval(tx, id, application.mode, round),
  });
}

const USER_STATUS_DETAIL = {
  diproses: "Perusahaan memproses lamaran Anda",
  diterima: "Anda diterima",
  ditolak: "Lamaran belum lolos",
} as const;
export type UserStatus = keyof typeof USER_STATUS_DETAIL;

/** Pembaruan manual di web atau bot, termasuk jawaban atas klasifikasi yang ragu. */
export async function setStatusByUser(
  userId: string,
  id: string,
  status: UserStatus,
  options: { note?: string; meta?: EventMeta; shownInTelegram?: boolean } = {},
) {
  const application = await getOwnedApplication(userId, id);
  return changeStatus(application, {
    to: status,
    detail: options.note?.trim() || USER_STATUS_DETAIL[status],
    source: "pengguna",
    meta: options.meta,
    shownInTelegram: options.shownInTelegram,
  });
}

/** Membuat surat bila belum ada. Surat yang sudah diedit pengguna tidak ditimpa. */
export async function ensureLetter(applicationId: string): Promise<string> {
  const a = schema.applications;
  const application = await db.query.applications.findFirst({ where: eq(a.id, applicationId) });
  if (!application) throw notFound("Lamaran");
  if (application.coverLetter) return application.coverLetter;
  const [job, profile] = await Promise.all([
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, application.jobId) }),
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, application.userId) }),
  ]);
  if (!job || !profile) throw notFound("Profil atau lowongan");
  const letter = await writeLetter(application.userId, profile, job);
  await db
    .update(a)
    .set({ coverLetter: letter.text, coverLetterBy: letter.by })
    .where(and(eq(a.id, applicationId), isNull(a.coverLetter)));
  const saved = await db.query.applications.findFirst({
    where: eq(a.id, applicationId),
    columns: { coverLetter: true },
  });
  return saved?.coverLetter ?? letter.text;
}

export const isLetterEditable = (a: Pick<Application, "status" | "sendState">) =>
  a.status === "menunggu_persetujuan" ||
  a.status === "gagal" ||
  (a.status === "antre" && a.sendState === "menunggu");

export async function editLetter(userId: string, id: string, text: string) {
  const application = await getOwnedApplication(userId, id);
  if (!isLetterEditable(application)) {
    throw new AppError(409, "surat_terkunci", "Surat tidak bisa diubah setelah lamaran terkirim.");
  }
  const changed = await db
    .update(schema.applications)
    .set({ coverLetter: text, coverLetterBy: "pengguna", updatedAt: new Date() })
    .where(and(eq(schema.applications.id, id), eq(schema.applications.sendState, application.sendState)))
    .returning({ id: schema.applications.id });
  if (!changed.length) throw new AppError(409, "surat_terkunci", "Lamaran sedang dikirim. Surat tidak bisa diubah.");
}

/** /jeda dan /lanjut. Lamaran yang antre tidak dikirim selama jeda. */
export async function setPaused(userId: string, paused: boolean) {
  await withTx(async (tx) => {
    await tx
      .update(schema.preferences)
      .set({ pausedAt: paused ? new Date() : null, updatedAt: new Date() })
      .where(eq(schema.preferences.userId, userId));
    if (paused) return;
    const a = schema.applications;
    const waiting = await tx
      .select({ id: a.id, mode: a.mode })
      .from(a)
      .where(and(eq(a.userId, userId), eq(a.status, "antre"), eq(a.sendState, "menunggu")));
    const slot = Date.now();
    for (const { id, mode } of waiting) {
      if (mode === "terbantu") continue;
      await enqueue("kirim_lamaran", { applicationId: id }, { tx, dedupeKey: `kirim:${id}:lanjut:${slot}` });
    }
    await enqueue("cocokkan", { userId }, { tx, dedupeKey: `cocokkan:${userId}:lanjut:${slot}` });
  });
}
