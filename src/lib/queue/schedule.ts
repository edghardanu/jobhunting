import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../db/client";
import { SCHEDULED_TYPES } from "../jobs/sources";
import { HOUR, MINUTE } from "../time";
import { enqueue, runQueue } from "./queue";

/** Sumber yang sudah waktunya ditarik. */
async function enqueueDueSources(now: Date) {
  const s = schema.jobSources;
  const due = await db
    .select({ id: s.id, interval: s.syncIntervalMinutes })
    .from(s)
    .where(
      and(
        eq(s.isEnabled, true),
        inArray(s.type, [...SCHEDULED_TYPES]),
        sql`coalesce(${s.lastSyncAt}, 0) + ${s.syncIntervalMinutes} * ${MINUTE} <= ${now.getTime()}`,
      ),
    );
  for (const { id, interval } of due) {
    const slot = Math.floor(now.getTime() / (interval * MINUTE));
    await enqueue("sinkron_sumber", { sourceId: id }, { dedupeKey: `sinkron:${id}:${slot}` });
  }
}

/** Detak terjadwal, dipanggil tiap menit oleh QStash, cron, atau skrip worker. */
export async function tick(now = new Date()) {
  await enqueueDueSources(now);
  const hour = Math.floor(now.getTime() / HOUR);
  await enqueue("perawatan", {}, { dedupeKey: `perawatan:${hour}` });
  // Lowongan kedaluwarsa tersaring dari rekomendasi paling lambat dalam 6 jam.
  await enqueue("cocokkan_semua", { since: String(now.getTime()) }, { dedupeKey: `cocokkan-semua:${Math.floor(hour / 6)}` });
  return runQueue();
}
