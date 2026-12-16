import { and, asc, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { after } from "next/server";
import { db, schema } from "../db/client";
import type { Tx } from "../db/tx";
import { createId } from "../ids";
import { log, reportError } from "../log";
import { MINUTE } from "../time";
import { NonRetryableSourceError } from "../jobs/source-error";

export type JobPayloads = {
  baca_cv: { resumeId: string };
  sinkron_sumber: { sourceId: string };
  cocokkan: { userId: string };
  kirim_lamaran: { applicationId: string };
  siapkan_lamaran: { applicationId: string };
  kirim_notifikasi: { notificationId: string };
  proses_balasan: { inboundId: string };
  hapus_berkas: { key: string };
  cocokkan_semua: { since: string };
  perawatan: Record<string, never>;
};
export type JobType = keyof JobPayloads;

export const JOB_LABEL: Record<JobType, string> = {
  baca_cv: "Baca CV",
  sinkron_sumber: "Tarik lowongan",
  cocokkan: "Cocokkan lowongan",
  kirim_lamaran: "Kirim lamaran",
  siapkan_lamaran: "Siapkan lamaran terbantu",
  kirim_notifikasi: "Kirim notifikasi",
  proses_balasan: "Proses balasan",
  hapus_berkas: "Hapus berkas",
  cocokkan_semua: "Cocokkan ulang semua pengguna",
  perawatan: "Pengingat dan pembersihan",
};

/** F-35: satu percobaan awal ditambah tiga pengulangan. */
export const MAX_ATTEMPTS = 4;
export const STUCK_AFTER = 5 * MINUTE;

type EnqueueOptions = { dedupeKey?: string; runAt?: Date; tx?: Tx };

/** Menaruh pekerjaan di antrean. Kunci yang sama tidak akan masuk dua kali. */
export async function enqueue<T extends JobType>(type: T, payload: JobPayloads[T], options: EnqueueOptions = {}) {
  await (options.tx ?? db)
    .insert(schema.queueJobs)
    .values({
      id: createId(),
      type,
      payload,
      dedupeKey: options.dedupeKey,
      runAt: options.runAt ?? new Date(),
      maxAttempts: MAX_ATTEMPTS,
    })
    .onConflictDoNothing();
}

async function claimNext() {
  const t = schema.queueJobs;
  const now = new Date();
  const next = db
    .select({ id: t.id })
    .from(t)
    .where(and(eq(t.state, "antre"), lte(t.runAt, now)))
    .orderBy(asc(t.runAt))
    .limit(1);
  const [job] = await db
    .update(t)
    .set({ state: "berjalan", lockedAt: now, attempts: sql`${t.attempts} + 1` })
    .where(and(inArray(t.id, next), eq(t.state, "antre")))
    .returning();
  return job;
}

/** Menunda pekerjaan tanpa menghitungnya sebagai kegagalan. */
export class Postpone extends Error {
  constructor(readonly until: Date) {
    super("ditunda");
  }
}

export async function runQueue({ maxJobs = 50, budgetMs = 45_000 } = {}) {
  const { handlers } = await import("./handlers");
  const t = schema.queueJobs;
  const startedAt = Date.now();

  // Proses yang mati di tengah jalan dikembalikan ke antrean.
  await db
    .update(t)
    .set({ state: "antre", lockedAt: null })
    .where(and(eq(t.state, "berjalan"), lt(t.lockedAt, new Date(startedAt - STUCK_AFTER))));

  let done = 0;
  while (done < maxJobs && Date.now() - startedAt < budgetMs) {
    const job = await claimNext();
    if (!job) break;
    done++;
    try {
      const handler = handlers[job.type as JobType] as (
        payload: Record<string, string>,
        info: { attempt: number; isLast: boolean },
      ) => Promise<void>;
      await handler(job.payload, { attempt: job.attempts, isLast: job.attempts >= job.maxAttempts });
      await db.update(t).set({ state: "selesai", finishedAt: new Date(), lastError: null }).where(eq(t.id, job.id));
    } catch (error) {
      if (error instanceof Postpone) {
        await db
          .update(t)
          .set({ state: "antre", runAt: error.until, lockedAt: null, attempts: sql`${t.attempts} - 1` })
          .where(eq(t.id, job.id));
        continue;
      }
      const message = error instanceof Error ? error.message : String(error);
      const isLast = error instanceof NonRetryableSourceError || job.attempts >= job.maxAttempts;
      await db
        .update(t)
        .set({
          state: isLast ? "gagal" : "antre",
          lastError: message.slice(0, 500),
          lockedAt: null,
          finishedAt: isLast ? new Date() : null,
          // Jeda 30 detik, 2 menit, lalu 4,5 menit.
          runAt: new Date(Date.now() + 30_000 * job.attempts ** 2),
        })
        .where(eq(t.id, job.id));
      if (isLast) await reportError(`antrean.${job.type}`, error, job.id);
      else log("warn", "antrean.ulang", { type: job.type, id: job.id, attempt: job.attempts, message });
    }
  }
  return done;
}

/** Menjalankan antrean setelah respons terkirim. Di luar permintaan HTTP tidak melakukan apa-apa. */
export function kickQueue() {
  try {
    after(() => runQueue());
  } catch {
    // Dipanggil dari worker atau pengujian: antrean dijalankan oleh pemanggilnya.
  }
}
