import "server-only";
import { and, count, desc, eq, getTableColumns, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import { db, schema } from "./db/client";
import { sha256 } from "./ids";
import { DAY } from "./time";

const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : null);

/** Metrik PRD 1.2 untuk 90 hari terakhir. Null berarti belum ada data. */
export async function getMetrics() {
  const since = Date.now() - 90 * DAY;
  const one = async <T>(query: ReturnType<typeof sql>) => (await db.get(query)) as T;
  const [speed, activation, relevance, email, notif] = await Promise.all([
    one<{ value: number | null }>(sql`
      with first as (
        select (min(m.created_at) - u.created_at) / 60000.0 as minutes
        from users u join matches m on m.user_id = u.id
        where u.created_at >= ${since} group by u.id
      )
      select avg(minutes) as value from (
        select minutes, row_number() over (order by minutes) as n, count(*) over () as total from first
      ) where n in ((total + 1) / 2, (total + 2) / 2)`),
    one<{ active: number; total: number }>(sql`
      select count(*) as total, coalesce(sum(
        exists (select 1 from resumes r where r.user_id = u.id and r.is_active = 1)
        and exists (select 1 from preferences p where p.user_id = u.id and p.completed_at is not null)
        and exists (select 1 from telegram_links t where t.user_id = u.id and t.is_active = 1)
      ), 0) as active from users u where u.created_at >= ${since}`),
    one<{ good: number; total: number }>(sql`
      select count(*) as total, coalesce(sum(state in ('disimpan', 'dilamar')), 0) as good
      from matches where created_at >= ${since} and state <> 'kedaluwarsa'`),
    one<{ good: number; total: number }>(sql`
      select count(*) as total, coalesce(sum(status <> 'gagal'), 0) as good
      from applications where mode = 'email' and created_at >= ${since} and (sent_at is not null or status = 'gagal')`),
    one<{ good: number; total: number }>(sql`
      select count(*) as total, coalesce(sum(state = 'terkirim' and sent_at - deliver_at < 60000), 0) as good
      from notifications where created_at >= ${since} and state in ('terkirim', 'gagal')`),
  ]);
  return [
    { label: "Daftar sampai rekomendasi pertama (median)", value: speed.value === null ? null : `${speed.value.toLocaleString("id-ID", { maximumFractionDigits: 1 })} menit`, target: "< 5 menit", ok: (speed.value ?? 0) < 5 },
    ...[
      { label: "Pengguna dengan CV, preferensi, dan Telegram", part: activation.active, total: activation.total, target: 60 },
      { label: "Rekomendasi disetujui atau disimpan", part: relevance.good, total: relevance.total, target: 30 },
      { label: "Lamaran email terkirim tanpa terpental", part: email.good, total: email.total, target: 95 },
      { label: "Notifikasi sampai dalam 1 menit", part: notif.good, total: notif.total, target: 99 },
    ].map(({ label, part, total, target }) => {
      const value = percent(part, total);
      return { label, value: value === null ? null : `${value}% (${part} dari ${total})`, target: `≥ ${target}%`, ok: (value ?? 100) >= target };
    }),
  ];
}

export async function getOverview() {
  const now = new Date();
  const enabled = db
    .select({ id: schema.jobSources.id })
    .from(schema.jobSources)
    .where(and(eq(schema.jobSources.isEnabled, true), ne(schema.jobSources.id, "contoh")));
  const [[users], [jobs], [sentToday], [failedJobs], [reports], [blocked]] = await Promise.all([
    db.select({ n: count() }).from(schema.users),
    db.select({ n: count() }).from(schema.jobs).where(and(gt(schema.jobs.expiresAt, now), isNull(schema.jobs.closedAt), ne(schema.jobs.moderation, "diblokir"), inArray(schema.jobs.sourceId, enabled))),
    db.select({ n: count() }).from(schema.applications).where(gt(schema.applications.sentAt, new Date(now.getTime() - DAY))),
    db.select({ n: count() }).from(schema.queueJobs).where(eq(schema.queueJobs.state, "gagal")),
    db.select({ n: count() }).from(schema.jobReports).where(isNull(schema.jobReports.resolvedAt)),
    db.select({ n: count() }).from(schema.jobs).where(eq(schema.jobs.moderation, "diblokir")),
  ]);
  return { users: users.n, jobs: jobs.n, sentToday: sentToday.n, failedJobs: failedJobs.n, reports: reports.n, blocked: blocked.n };
}

export const listSources = () =>
  db
    .select({
      source: schema.jobSources,
      active: count(schema.jobs.id),
    })
    .from(schema.jobSources)
    .leftJoin(
      schema.jobs,
      and(
        eq(schema.jobs.sourceId, schema.jobSources.id),
        gt(schema.jobs.expiresAt, new Date()),
        isNull(schema.jobs.closedAt),
        ne(schema.jobs.moderation, "diblokir"),
      ),
    )
    .where(ne(schema.jobSources.id, "contoh"))
    .groupBy(schema.jobSources.id)
    .orderBy(desc(schema.jobSources.isEnabled), schema.jobSources.name);

export const listQueue = () =>
  db.query.queueJobs.findMany({
    where: inArray(schema.queueJobs.state, ["antre", "berjalan", "gagal"]),
    orderBy: [desc(eq(schema.queueJobs.state, "gagal")), schema.queueJobs.runAt],
    limit: 100,
  });

export const listErrors = () => db.query.errorLogs.findMany({ orderBy: desc(schema.errorLogs.createdAt), limit: 100 });

/** Vektor tidak ditampilkan, jadi tidak ikut diambil. */
const jobColumns = { ...getTableColumns(schema.jobs), embedding: sql<null>`null` };

/** Lowongan yang diblokir otomatis atau dilaporkan dan belum ditinjau. */
export async function listModeration() {
  const open = db.select({ id: schema.jobReports.jobId }).from(schema.jobReports).where(isNull(schema.jobReports.resolvedAt));
  const jobs = await db
    .select({ job: jobColumns, sourceName: schema.jobSources.name })
    .from(schema.jobs)
    .innerJoin(schema.jobSources, eq(schema.jobSources.id, schema.jobs.sourceId))
    .where(and(isNull(schema.jobs.ownerUserId), or(eq(schema.jobs.moderation, "diblokir"), inArray(schema.jobs.id, open))))
    .orderBy(desc(schema.jobs.updatedAt))
    .limit(100);
  const ids = jobs.map((j) => j.job.id);
  const reports = ids.length
    ? await db.query.jobReports.findMany({ where: and(inArray(schema.jobReports.jobId, ids), isNull(schema.jobReports.resolvedAt)) })
    : [];
  return jobs.map((j) => ({ ...j, reports: reports.filter((r) => r.jobId === j.job.id) }));
}

export const listAdminJobs = () =>
  db
    .select({
      job: jobColumns,
      sourceName: schema.jobSources.name,
      applications: sql<number>`(select count(*) from applications a where a.job_id = ${schema.jobs.id})`,
    })
    .from(schema.jobs)
    .innerJoin(schema.jobSources, eq(schema.jobSources.id, schema.jobs.sourceId))
    .where(and(isNull(schema.jobs.ownerUserId), ne(schema.jobSources.id, "contoh")))
    .orderBy(desc(schema.jobs.createdAt))
    .limit(100);

/** Data tiap tab. Dipakai halaman dan pemeriksa perubahan, jadi keduanya selalu melihat hal yang sama. */
export const adminData = {
  ringkasan: async () => {
    const [metrics, overview] = await Promise.all([getMetrics(), getOverview()]);
    return { metrics, overview };
  },
  sumber: async () => listSources(),
  lowongan: async () => listAdminJobs(),
  moderasi: listModeration,
  antrean: async () => listQueue(),
  galat: async () => listErrors(),
};
export type AdminTab = keyof typeof adminData;
export type AdminData = { [T in AdminTab]: Awaited<ReturnType<(typeof adminData)[T]>> };

export const isAdminTab = (tab: unknown): tab is AdminTab => typeof tab === "string" && Object.hasOwn(adminData, tab);
export const versionOf = (data: unknown) => sha256(JSON.stringify(data));
