import { and, eq, gt, inArray, isNotNull, isNull, lte, notInArray, sql } from "drizzle-orm";
import { embed } from "../ai/embed";
import { db, schema } from "../db/client";
import { createId } from "../ids";
import { log, reportError } from "../log";
import { enqueue } from "../queue/queue";
import { normalizeJob, type NormalizedJob } from "./normalize";
import { fetchFromSource, type SearchQuery, type Trigger } from "./sources";
import type { RawJob } from "./types";
import { MINUTE } from "../time";

type Source = typeof schema.jobSources.$inferSelect;

/** 15 kueri tiap 6 jam tetap di bawah kuota gratis Jooble (100 per hari). */
const MAX_QUERIES = 15;

const queriesFor = (p: { jobTitles: string[]; locations: string[] }) =>
  p.jobTitles.flatMap((keywords) => (p.locations.length ? p.locations : ["Indonesia"]).map((location) => ({ keywords, location })));

/** Kombinasi posisi dan kota yang paling banyak diminati pengguna aktif. */
async function demandQueries(): Promise<SearchQuery[]> {
  const rows = await db
    .select({ jobTitles: schema.preferences.jobTitles, locations: schema.preferences.locations })
    .from(schema.preferences)
    .where(isNotNull(schema.preferences.completedAt));
  const demand = new Map<string, { query: SearchQuery; count: number }>();
  for (const query of rows.flatMap(queriesFor)) {
    const key = `${query.keywords}|${query.location}`;
    const entry = demand.get(key) ?? { query, count: 0 };
    entry.count++;
    demand.set(key, entry);
  }
  return [...demand.values()].sort((a, b) => b.count - a.count).slice(0, MAX_QUERIES).map((d) => d.query);
}

/** Menyimpan lowongan. Baris yang sama (sumber + id asal) diperbarui, bukan digandakan. */
export async function upsertJobs(sourceId: string, raws: RawJob[], ownerUserId: string | null = null): Promise<string[]> {
  const now = new Date();
  const unique = new Map<string, NormalizedJob>();
  for (const raw of raws) {
    const job = normalizeJob(raw, now);
    if (job) unique.set(job.externalId, job);
  }
  const jobs = [...unique.values()];
  const ids: string[] = [];
  for (let i = 0; i < jobs.length; i += 50) {
    const chunk = jobs.slice(i, i + 50);
    const vectors = await embed(
      chunk.map((j) => ({ title: j.title, skills: j.skills, text: j.description.slice(0, 1500) })),
      "document",
    );
    const t = schema.jobs;
    const rows = await db
      .insert(t)
      .values(
        chunk.map((job, n) => ({
          id: createId(),
          sourceId,
          ownerUserId,
          ...job,
          embedding: vectors[n].vector,
          embeddingModel: vectors[n].model,
        })),
      )
      .onConflictDoUpdate({
        target: [t.sourceId, t.externalId],
        set: {
          title: sql`excluded.title`,
          company: sql`excluded.company`,
          location: sql`excluded.location`,
          cities: sql`excluded.cities_json`,
          workMode: sql`excluded.work_mode`,
          jobType: sql`excluded.job_type`,
          salaryMin: sql`excluded.salary_min`,
          salaryMax: sql`excluded.salary_max`,
          salaryNote: sql`excluded.salary_note`,
          minExperience: sql`excluded.min_experience`,
          minEducation: sql`excluded.min_education`,
          description: sql`excluded.description`,
          skills: sql`excluded.skills_json`,
          language: sql`excluded.language`,
          url: sql`excluded.url`,
          applyMethod: sql`excluded.apply_method`,
          applyTarget: sql`excluded.apply_target`,
          dedupeHash: sql`excluded.dedupe_hash`,
          fraudReasons: sql`excluded.fraud_reasons_json`,
          // Keputusan admin tidak ditimpa oleh penarikan berikutnya.
          moderation: sql`case when ${t.moderation} = 'aktif' then excluded.moderation else ${t.moderation} end`,
          expiresAt: sql`excluded.expires_at`,
          embedding: sql`excluded.embedding`,
          embeddingModel: sql`excluded.embedding_model`,
          updatedAt: now,
        },
      })
      .returning({ id: t.id });
    ids.push(...rows.map((r) => r.id));
  }
  return ids;
}

/** Untuk sumber yang selalu mengirim daftar lengkap: yang hilang sudah berakhir. Bila muncul lagi, tanggalnya ikut pulih. */
async function expireMissing(sourceId: string, ids: string[]) {
  const t = schema.jobs;
  const now = new Date();
  await db.update(t).set({ expiresAt: now }).where(and(eq(t.sourceId, sourceId), gt(t.expiresAt, now), notInArray(t.id, ids)));
}

async function runSource(source: Source, queries: SearchQuery[], trigger: Trigger | null) {
  const raws = await fetchFromSource(source, { queries, trigger });
  const ids = await upsertJobs(source.id, raws);
  if (source.type === "jobicy" && ids.length) await expireMissing(source.id, ids);
  await db
    .update(schema.jobSources)
    .set({ lastSyncAt: new Date(), lastError: null, lastCount: ids.length })
    .where(eq(schema.jobSources.id, source.id));
  log("info", "sumber.sinkron", { source: source.name, count: ids.length });
  return ids.length;
}

export async function syncSource(sourceId: string) {
  const source = await db.query.jobSources.findFirst({ where: eq(schema.jobSources.id, sourceId) });
  if (!source?.isEnabled) return;
  try {
    const queries = source.type === "jooble" || source.type === "himalayas" ? await demandQueries() : [];
    await runSource(source, queries, null);
    await enqueueMatchAll();
  } catch (error) {
    await db
      .update(schema.jobSources)
      .set({ lastError: error instanceof Error ? error.message.slice(0, 300) : "Gagal", lastSyncAt: new Date() })
      .where(eq(schema.jobSources.id, sourceId));
    throw error;
  }
}

/** Dipicu tombol "Perbarui lowongan": mencari dengan preferensi pengguna itu sendiri. */
export async function refreshForUser(userId: string, trigger: Trigger) {
  const prefs = await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) });
  const sources = await db.query.jobSources.findMany({
    where: and(eq(schema.jobSources.isEnabled, true), inArray(schema.jobSources.type, ["himalayas", "jooble", "jobstreet", "careerjet"])),
  });
  if (!prefs) return { found: 0, failedSources: [] as string[] };
  let found = 0;
  const failedSources: string[] = [];
  for (const source of sources) {
    if (
      source.type === "jobstreet" &&
      source.lastSyncAt &&
      Date.now() - source.lastSyncAt.getTime() < source.syncIntervalMinutes * MINUTE
    ) {
      continue;
    }
    try {
      // Kuota Jooble dan Careerjet dihitung per pencarian. Himalayas hanya mencari per posisi.
      const queries = queriesFor(prefs);
      found += await runSource(source, source.type === "himalayas" ? queries : queries.slice(0, 3), trigger);
    } catch (error) {
      failedSources.push(source.name);
      await reportError("sumber.perbarui", error, source.name);
    }
  }
  return { found, failedSources };
}

/** Lowongan berubah: semua pengguna dicocokkan ulang secara bertahap. */
export const enqueueMatchAll = () => enqueue("cocokkan_semua", { since: String(Date.now()) });

/** Syarat API sumber: lowongan yang kedaluwarsa dihapus. Yang pernah dilamar tetap ada sebagai riwayat pengguna. */
export async function removeExpiredJobs(now: Date) {
  const j = schema.jobs;
  const rows = await db
    .select({ id: j.id })
    .from(j)
    .innerJoin(schema.jobSources, eq(schema.jobSources.id, j.sourceId))
    .leftJoin(schema.applications, eq(schema.applications.jobId, j.id))
    .where(and(inArray(schema.jobSources.type, ["himalayas", "jobicy", "jooble", "jobstreet"]), lte(j.expiresAt, now), isNull(schema.applications.id)))
    .limit(500);
  if (!rows.length) return;
  const ids = rows.map((r) => r.id);
  // Dihapus satu per satu supaya tidak bergantung pada pengaturan foreign key di server.
  await db.delete(schema.matches).where(inArray(schema.matches.jobId, ids));
  await db.delete(schema.jobReports).where(inArray(schema.jobReports.jobId, ids));
  await db.delete(j).where(inArray(j.id, ids));
}
