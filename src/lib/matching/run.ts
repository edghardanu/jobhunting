import { and, eq, gt, inArray, isNotNull, isNull, lt, ne, notInArray, or, sql } from "drizzle-orm";
import { embed, embeddingModel } from "../ai/embed";
import {
  AUTO_THRESHOLD,
  effectiveExperienceYears,
  educationRank,
  EDUCATION_OPTIONS,
  RECOMMEND_THRESHOLD,
} from "../constants/options";
import { CITY_NAMES, cityMatches } from "../constants/cities";
import { activeConsents } from "../consent";
import { db, schema } from "../db/client";
import { createId } from "../ids";
import { reportError } from "../log";
import { enqueue } from "../queue/queue";
import { localDay } from "../time";
import { changeStatus, createApplication, resolveMode } from "../applications/service";
import { mandatoryFilter, scoreJob, type Candidate, type JobForMatch } from "./score";

const SHORTLIST = 500;
const MAX_MATCHES = 100;
/** Pesan persetujuan yang boleh menunggu bersamaan, supaya bot tidak membanjiri pengguna. */
const MAX_PENDING = 5;

type JobRow = typeof schema.jobs.$inferSelect;

export const toJobForMatch = (job: JobRow): JobForMatch => ({
  ...job,
  embedding: job.embedding && job.embeddingModel ? { vector: job.embedding, model: job.embeddingModel } : null,
});

/** Null bila profil belum dikonfirmasi (F-15) atau preferensi belum lengkap. */
export async function loadCandidate(userId: string): Promise<Candidate | null> {
  const [profile, prefs] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, userId) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) }),
  ]);
  if (!profile?.confirmedAt || !prefs?.completedAt) return null;

  let { embedding, embeddingModel: model } = profile;
  if (!embedding || model !== embeddingModel()) {
    const [fresh] = await embed(
      [{ title: prefs.jobTitles.join(", "), skills: profile.skills, text: profile.experiences.map((e) => e.title).join(", ") }],
      "query",
    );
    embedding = fresh.vector;
    model = fresh.model;
    await db.update(schema.profiles).set({ embedding, embeddingModel: model }).where(eq(schema.profiles.userId, userId));
  }
  return {
    userId,
    jobTitles: prefs.jobTitles,
    salaryMin: prefs.salaryMin,
    salaryMax: prefs.salaryMax,
    locations: prefs.locations,
    workModes: prefs.workModes,
    jobTypes: prefs.jobTypes,
    minExperience: prefs.minExperience,
    minEducation: prefs.minEducation,
    companyBlacklist: prefs.companyBlacklist,
    skills: profile.skills,
    experienceTitles: profile.experiences.map((e) => e.title).filter(Boolean),
    cvExperienceYears: profile.experienceYears,
    embedding: { vector: embedding, model: model! },
    weights: prefs.weights,
  };
}

/** Padanan SQL dari aturan lokasi di mandatoryFilter, supaya jatah shortlist tidak habis oleh kota lain. */
function locationFilter(c: Candidate) {
  const j = schema.jobs;
  const remote = c.workModes.includes("remote") ? eq(j.workMode, "remote") : undefined;
  const present = c.workModes.filter((m) => m !== "remote");
  const cities = [...new Set([...c.locations, ...CITY_NAMES.filter((city) => c.locations.some((l) => cityMatches(l, city)))])];
  const nearby =
    present.length && cities.length
      ? and(
          or(isNull(j.workMode), inArray(j.workMode, present)),
          sql`exists (select 1 from json_each(${j.cities}) where value in ${cities})`,
        )
      : undefined;
  return or(remote, nearby) ?? sql`0`;
}

/** Penyaring murah di database, diurutkan dengan pencarian vektor libSQL. */
async function shortlist(c: Candidate, now: Date) {
  const j = schema.jobs;
  const years = effectiveExperienceYears(c.minExperience, c.cvExperienceYears);
  const levels = EDUCATION_OPTIONS.filter((e) => e.rank <= educationRank(c.minEducation)).map((e) => e.id);
  const vector = JSON.stringify(c.embedding!.vector);
  const enabled = db
    .select({ id: schema.jobSources.id })
    .from(schema.jobSources)
    .where(and(eq(schema.jobSources.isEnabled, true), ne(schema.jobSources.id, "contoh")));
  return db
    .select()
    .from(j)
    .where(
      and(
        gt(j.expiresAt, now),
        isNull(j.closedAt),
        ne(j.moderation, "diblokir"),
        // Tanda + mencegah SQLite memakai indeks sumber atau pemilik, yang jauh lebih lambat dari jobs_shortlist_idx.
        sql`+${j.sourceId} in ${enabled}`,
        sql`(+${j.ownerUserId} is null or +${j.ownerUserId} = ${c.userId})`,
        or(isNull(j.minExperience), sql`${j.minExperience} <= ${years}`),
        or(isNull(j.minEducation), inArray(j.minEducation, levels)),
        c.jobTypes.length ? or(isNull(j.jobType), inArray(j.jobType, c.jobTypes)) : undefined,
        locationFilter(c),
      ),
    )
    .orderBy(
      sql`case when ${j.embeddingModel} = ${c.embedding!.model} then vector_distance_cos(${j.embedding}, vector32(${vector})) else 1 end`,
    )
    .limit(SHORTLIST);
}

/** Satu lowongan per duplikat: utamakan yang bisa dilamar otomatis, lalu yang deskripsinya penuh. */
export function removeDuplicates<T extends { dedupeHash: string; applyMethod: string; isSnippet: boolean; ownerUserId: string | null }>(jobs: T[]) {
  const rank = (j: T) => (j.ownerUserId ? 4 : 0) + (j.applyMethod === "situs" ? 0 : 2) + (j.isSnippet ? 0 : 1);
  const best = new Map<string, T>();
  for (const job of jobs) {
    const current = best.get(job.dedupeHash);
    if (!current || rank(job) > rank(current)) best.set(job.dedupeHash, job);
  }
  return [...best.values()];
}

export async function matchUser(userId: string) {
  const candidate = await loadCandidate(userId);
  if (!candidate) return 0;
  const now = new Date();
  const rows = await shortlist(candidate, now);

  await withdrawStaleProposals(candidate, now);
  const existing = await db
    .select({ jobId: schema.applications.jobId, hash: schema.jobs.dedupeHash, status: schema.applications.status })
    .from(schema.applications)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .where(eq(schema.applications.userId, userId));
  // Usulan yang belum diputuskan tetap tampil sebagai rekomendasi, tetapi duplikatnya tidak.
  const taken = new Map(existing.map((a) => [a.hash, a.status === "menunggu_persetujuan" ? a.jobId : null]));

  const scored = removeDuplicates(rows.filter((job) => !taken.has(job.dedupeHash) || taken.get(job.dedupeHash) === job.id))
    .map((job) => ({ job, view: toJobForMatch(job) }))
    .filter(({ view }) => mandatoryFilter(candidate, view, now) === null)
    .map(({ job, view }) => ({ job, ...scoreJob(candidate, view) }))
    .filter((m) => m.score >= RECOMMEND_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATCHES);

  const m = schema.matches;
  if (scored.length) {
    await db
      .insert(m)
      .values(scored.map(({ job, score, reasons }) => ({ id: createId(), userId, jobId: job.id, score, reasons })))
      .onConflictDoUpdate({
        target: [m.userId, m.jobId],
        set: {
          score: sql`excluded.score`,
          reasons: sql`excluded.reasons_json`,
          state: sql`case when ${m.state} = 'kedaluwarsa' then 'baru' else ${m.state} end`,
          updatedAt: now,
        },
      });
  }
  // Rekomendasi lama yang tidak lagi lolos filter tidak boleh tetap tampil.
  const keep = scored.map((s) => s.job.id);
  await db
    .update(m)
    .set({ state: "kedaluwarsa", updatedAt: now })
    .where(
      and(
        eq(m.userId, userId),
        inArray(m.state, ["baru", "disimpan"]),
        keep.length ? notInArray(m.jobId, keep) : undefined,
      ),
    );

  await proposeApplications(userId, now);
  return scored.length;
}

/** Lama satu potongan pencocokan massal, supaya notifikasi dan pengiriman tidak tertahan di antrean. */
const MATCH_ALL_CHUNK = 5_000;

/** Mencocokkan pengguna yang belum dicocokkan sejak `since`, lalu menaruh sisanya kembali di antrean. */
export async function matchAll(since: Date) {
  const p = schema.preferences;
  const startedAt = Date.now();
  while (Date.now() - startedAt < MATCH_ALL_CHUNK) {
    const next = db
      .select({ userId: p.userId })
      .from(p)
      .where(and(isNotNull(p.completedAt), or(isNull(p.matchedAt), lt(p.matchedAt, since))))
      .orderBy(p.matchedAt)
      .limit(1);
    // Diklaim lebih dulu, sehingga dua proses tidak mengerjakan pengguna yang sama.
    const [claimed] = await db
      .update(p)
      .set({ matchedAt: new Date(Math.max(Date.now(), since.getTime())) })
      .where(inArray(p.userId, next))
      .returning({ userId: p.userId });
    if (!claimed) return;
    try {
      await matchUser(claimed.userId);
    } catch (error) {
      // Satu pengguna yang gagal tidak menghentikan yang lain.
      await reportError("pencocokan", error, claimed.userId);
    }
  }
  await enqueue("cocokkan_semua", { since: String(since.getTime()) });
}

/**
 * Menarik usulan yang belum diputuskan bila lowongannya sudah tidak memenuhi filter wajib,
 * misalnya kedaluwarsa atau perusahaannya baru masuk daftar yang dihindari.
 */
async function withdrawStaleProposals(candidate: Candidate, now: Date) {
  const a = schema.applications;
  const pending = await db
    .select({ application: a, job: schema.jobs })
    .from(a)
    .innerJoin(schema.jobs, eq(schema.jobs.id, a.jobId))
    .where(and(eq(a.userId, candidate.userId), eq(a.status, "menunggu_persetujuan")));
  for (const { application, job } of pending) {
    const reason = mandatoryFilter(candidate, toJobForMatch(job), now);
    if (!reason) continue;
    if (reason === "tidak_aktif" || reason === "diblokir") {
      await changeStatus(application, {
        to: "dibatalkan",
        detail: reason === "diblokir" ? "Lowongan ditarik karena mencurigakan" : "Lowongan sudah ditutup",
        source: "sistem",
      });
    } else if (!job.ownerUserId) {
      // Preferensi berubah. Dihapus, bukan dibatalkan, supaya bisa diusulkan lagi bila preferensinya dikembalikan.
      await db.delete(a).where(and(eq(a.id, application.id), eq(a.status, "menunggu_persetujuan")));
    }
  }
}

/**
 * Tinjau dulu: membuat lamaran yang menunggu persetujuan.
 * Otomatis penuh: lowongan mode A/B dengan skor di atas ambang langsung masuk antrean.
 */
async function proposeApplications(userId: string, now: Date) {
  const [user, prefs] = await Promise.all([
    db.query.users.findFirst({ where: eq(schema.users.id, userId) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) }),
  ]);
  if (!user || !prefs || prefs.pausedAt || !user.onboardedAt) return;

  const a = schema.applications;
  const existing = await db
    .select({ status: a.status, createdAt: a.createdAt, approvedBy: a.approvedBy })
    .from(a)
    .where(eq(a.userId, userId));
  const today = localDay(now, user.timezone);
  let createdToday = existing.filter((e) => e.approvedBy !== "pengguna" && localDay(e.createdAt, user.timezone) === today).length;
  let pending = existing.filter((e) => e.status === "menunggu_persetujuan").length;

  const autoAllowed = prefs.applyMode === "otomatis" && (await activeConsents(userId)).has("lamar_otomatis");
  const open = await db
    .select({ match: schema.matches, job: schema.jobs })
    .from(schema.matches)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.matches.jobId))
    .where(and(eq(schema.matches.userId, userId), eq(schema.matches.state, "baru")))
    .orderBy(sql`${schema.matches.score} desc`)
    .limit(50);

  for (const { match, job } of open) {
    if (createdToday >= prefs.dailyLimit) break;
    const auto =
      autoAllowed &&
      resolveMode(job) !== "terbantu" &&
      match.score >= Math.max(AUTO_THRESHOLD, prefs.scoreThreshold) &&
      // Lowongan dengan tanda kewaspadaan selalu ditinjau pengguna dulu.
      job.fraudReasons.length === 0;
    if (!auto && pending >= MAX_PENDING) continue;
    const created = await createApplication({ userId, jobId: job.id, approvedBy: auto ? "otomatis" : null });
    if (!created.isNew) continue;
    createdToday++;
    if (!auto) pending++;
  }
}
