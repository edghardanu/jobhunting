import "server-only";
import { and, count, desc, eq, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { resolveMode } from "./applications/service";
import type { ApplicationStatus, ApplyMode, StatusTab } from "./constants/status";
import { db, schema } from "./db/client";
import { mandatoryFilter, scoreJob } from "./matching/score";
import { loadCandidate, toJobForMatch } from "./matching/run";
import type { MatchReasons } from "./matching/types";
import { MAX_DAILY_APPLICATIONS } from "./constants/options";
import { localDay } from "./time";

type Job = typeof schema.jobs.$inferSelect;

/** Data lowongan yang aman dan cukup untuk ditampilkan di klien. */
export type JobView = {
  id: string;
  title: string;
  company: string;
  location: string;
  cities: string[];
  workMode: Job["workMode"];
  jobType: Job["jobType"];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNote: string | null;
  minExperience: number | null;
  minEducation: Job["minEducation"];
  isSnippet: boolean;
  url: string | null;
  mode: ApplyMode;
  cautions: string[];
  postedAt: Date | null;
  expiresAt: Date;
  sourceName: string;
  isOwn: boolean;
};

export type MatchView = {
  job: JobView;
  matchId: string | null;
  score: number;
  reasons: MatchReasons | null;
  saved: boolean;
  application: { id: string; status: ApplicationStatus } | null;
};

const toJobView = (job: Job, sourceName: string): JobView => ({
  id: job.id,
  title: job.title,
  company: job.company,
  location: job.location,
  cities: job.cities,
  workMode: job.workMode,
  jobType: job.jobType,
  salaryMin: job.salaryMin,
  salaryMax: job.salaryMax,
  salaryNote: job.salaryNote,
  minExperience: job.minExperience,
  minEducation: job.minEducation,
  isSnippet: job.isSnippet,
  url: job.url,
  mode: resolveMode(job),
  cautions: job.fraudReasons,
  postedAt: job.postedAt,
  expiresAt: job.expiresAt,
  sourceName,
  isOwn: job.ownerUserId !== null,
});

/** Rekomendasi yang masih terbuka, skor tertinggi dulu. */
export async function listMatches(userId: string, limit = 100): Promise<MatchView[]> {
  const rows = await db
    .select({ match: schema.matches, job: schema.jobs, sourceName: schema.jobSources.name, application: schema.applications })
    .from(schema.matches)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.matches.jobId))
    .innerJoin(schema.jobSources, eq(schema.jobSources.id, schema.jobs.sourceId))
    .leftJoin(
      schema.applications,
      and(eq(schema.applications.jobId, schema.matches.jobId), eq(schema.applications.userId, userId)),
    )
    .where(
      and(
        eq(schema.matches.userId, userId),
        inArray(schema.matches.state, ["baru", "disimpan"]),
        ne(schema.jobs.moderation, "diblokir"),
        isNull(schema.jobs.closedAt),
        sql`${schema.jobs.expiresAt} > ${Date.now()}`,
      ),
    )
    .orderBy(desc(schema.matches.score), desc(schema.jobs.postedAt))
    .limit(limit);
  return rows.map(({ match, job, sourceName, application }) => ({
    job: toJobView(job, sourceName),
    matchId: match.id,
    score: match.score,
    reasons: match.reasons,
    saved: match.state === "disimpan",
    application: application ? { id: application.id, status: application.status } : null,
  }));
}

/** Satu lowongan untuk halaman detail. Lowongan kiriman pengguna lain tidak terlihat. */
export async function getJobForUser(userId: string, jobId: string) {
  const [row] = await db
    .select({ job: schema.jobs, sourceName: schema.jobSources.name })
    .from(schema.jobs)
    .innerJoin(schema.jobSources, eq(schema.jobSources.id, schema.jobs.sourceId))
    .where(and(eq(schema.jobs.id, jobId), or(isNull(schema.jobs.ownerUserId), eq(schema.jobs.ownerUserId, userId))));
  if (!row) return null;
  const [match, application, candidate] = await Promise.all([
    db.query.matches.findFirst({ where: and(eq(schema.matches.userId, userId), eq(schema.matches.jobId, jobId)) }),
    db.query.applications.findFirst({ where: and(eq(schema.applications.userId, userId), eq(schema.applications.jobId, jobId)) }),
    loadCandidate(userId),
  ]);
  const view = toJobForMatch(row.job);
  const fresh = match ?? (candidate ? scoreJob(candidate, view) : null);
  return {
    item: {
      job: toJobView(row.job, row.sourceName),
      matchId: match?.id ?? null,
      score: fresh?.score ?? 0,
      reasons: fresh?.reasons ?? null,
      saved: match?.state === "disimpan",
      application: application ? { id: application.id, status: application.status } : null,
    },
    description: row.job.description,
    /** Alasan lowongan tidak masuk rekomendasi, bila ada. */
    blockedBy: candidate ? mandatoryFilter(candidate, view, new Date()) : null,
  };
}

const TAB_FILTER: Record<Exclude<StatusTab, "semua">, ReturnType<typeof and>> = {
  tindakan: or(
    inArray(schema.applications.status, ["menunggu_persetujuan", "gagal"]),
    and(eq(schema.applications.status, "antre"), eq(schema.applications.mode, "terbantu")),
    sql`exists (
      select 1 from inbound_emails i
      where i.application_id = ${schema.applications.id} and i.label is not null and i.resolved_at is null
    )`,
  ),
  diproses: eq(schema.applications.status, "diproses"),
  diterima: eq(schema.applications.status, "diterima"),
  ditolak: eq(schema.applications.status, "ditolak"),
};

export async function listApplications(userId: string, tab: StatusTab = "semua", limit = 200) {
  return db
    .select({
      id: schema.applications.id,
      code: schema.applications.code,
      mode: schema.applications.mode,
      status: schema.applications.status,
      approvedAt: schema.applications.approvedAt,
      sentAt: schema.applications.sentAt,
      updatedAt: schema.applications.updatedAt,
      title: schema.jobs.title,
      company: schema.jobs.company,
      needsAnswer: sql<number>`exists (
        select 1 from inbound_emails i
        where i.application_id = ${schema.applications.id} and i.label is not null and i.resolved_at is null
      )`.mapWith(Boolean),
      processed: sql<number>`exists (
        select 1 from application_events e
        where e.application_id = ${schema.applications.id} and e.kind = 'status' and e.status = 'diproses'
      )`.mapWith(Boolean),
    })
    .from(schema.applications)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .where(and(eq(schema.applications.userId, userId), tab === "semua" ? undefined : TAB_FILTER[tab]))
    .orderBy(desc(schema.applications.updatedAt))
    .limit(limit);
}
export type ApplicationRow = Awaited<ReturnType<typeof listApplications>>[number];

export async function countTabs(userId: string) {
  const entries = await Promise.all(
    (Object.keys(TAB_FILTER) as Exclude<StatusTab, "semua">[]).map(async (tab) => {
      const [row] = await db
        .select({ total: count() })
        .from(schema.applications)
        .where(and(eq(schema.applications.userId, userId), TAB_FILTER[tab]));
      return [tab, row.total] as const;
    }),
  );
  const [all] = await db.select({ total: count() }).from(schema.applications).where(eq(schema.applications.userId, userId));
  return { semua: all.total, ...Object.fromEntries(entries) } as Record<StatusTab, number>;
}

export async function getApplicationForUser(userId: string, id: string) {
  const [row] = await db
    .select({ application: schema.applications, job: schema.jobs, sourceName: schema.jobSources.name, resume: schema.resumes })
    .from(schema.applications)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .innerJoin(schema.jobSources, eq(schema.jobSources.id, schema.jobs.sourceId))
    .leftJoin(schema.resumes, eq(schema.resumes.id, schema.applications.resumeId))
    .where(and(eq(schema.applications.id, id), eq(schema.applications.userId, userId)));
  if (!row) return null;
  const [events, emails, match] = await Promise.all([
    db.query.applicationEvents.findMany({
      where: eq(schema.applicationEvents.applicationId, id),
      orderBy: schema.applicationEvents.createdAt,
    }),
    db.query.inboundEmails.findMany({
      where: eq(schema.inboundEmails.applicationId, id),
      orderBy: desc(schema.inboundEmails.createdAt),
    }),
    db.query.matches.findFirst({ where: and(eq(schema.matches.userId, userId), eq(schema.matches.jobId, row.job.id)) }),
  ]);
  const openEmails = new Set(emails.filter((e) => e.label && !e.resolvedAt).map((e) => e.id));
  return {
    application: row.application,
    job: toJobView(row.job, row.sourceName),
    description: row.job.description,
    resume: row.resume ? { id: row.resume.id, fileName: row.resume.fileName } : null,
    events,
    emails,
    score: match?.score ?? null,
    question:
      events.findLast((e) => e.kind === "perlu_konfirmasi" && e.meta?.inboundEmailId && openEmails.has(e.meta.inboundEmailId)) ?? null,
  };
}
export type ApplicationDetail = NonNullable<Awaited<ReturnType<typeof getApplicationForUser>>>;

/** Keadaan yang ditampilkan di bilah samping dan banner. */
export async function getShellState(userId: string) {
  const [prefs, link, [pending]] = await Promise.all([
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId), columns: { pausedAt: true, applyMode: true } }),
    db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, userId), columns: { isActive: true } }),
    db
      .select({ total: count() })
      .from(schema.applications)
      .where(and(eq(schema.applications.userId, userId), eq(schema.applications.status, "menunggu_persetujuan"))),
  ]);
  return {
    paused: Boolean(prefs?.pausedAt),
    telegram: link ? (link.isActive ? ("terhubung" as const) : ("terputus" as const)) : ("belum" as const),
    pending: pending.total,
  };
}

export async function getStatusCounts(userId: string) {
  const rows = await db
    .select({ status: schema.applications.status, total: count() })
    .from(schema.applications)
    .where(eq(schema.applications.userId, userId))
    .groupBy(schema.applications.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.total])) as Partial<Record<ApplicationStatus, number>>;
}

/** Mode kontrol dan pemakaian kuota hari ini menurut zona waktu pengguna. */
export async function getAutomationState(userId: string, timeZone: string) {
  const [prefs, [sent]] = await Promise.all([
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) }),
    db
      .select({ total: count() })
      .from(schema.applications)
      .where(and(eq(schema.applications.userId, userId), eq(schema.applications.sendDay, localDay(new Date(), timeZone)))),
  ]);
  return {
    paused: Boolean(prefs?.pausedAt),
    mode: prefs?.applyMode ?? "tinjau",
    dailyLimit: prefs?.dailyLimit ?? MAX_DAILY_APPLICATIONS,
    sentToday: sent.total,
  };
}
