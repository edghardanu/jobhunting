import { eq, inArray } from "drizzle-orm";
import { db, schema } from "./db/client";
import { withTx } from "./db/tx";
import { enqueue } from "./queue/queue";

/** F-02: seluruh data milik pengguna dalam satu berkas JSON. */
export async function exportAccount(userId: string) {
  const [user, profile, preferences, resumes, consents, matches, applications, telegram, reports] = await Promise.all([
    db.query.users.findFirst({ where: eq(schema.users.id, userId) }),
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, userId), columns: { embedding: false, embeddingModel: false } }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, userId) }),
    db.query.resumes.findMany({ where: eq(schema.resumes.userId, userId), columns: { storageKey: false } }),
    db.query.consents.findMany({ where: eq(schema.consents.userId, userId) }),
    db
      .select({ title: schema.jobs.title, company: schema.jobs.company, score: schema.matches.score, state: schema.matches.state, createdAt: schema.matches.createdAt })
      .from(schema.matches)
      .innerJoin(schema.jobs, eq(schema.jobs.id, schema.matches.jobId))
      .where(eq(schema.matches.userId, userId)),
    db
      .select({ application: schema.applications, title: schema.jobs.title, company: schema.jobs.company, url: schema.jobs.url })
      .from(schema.applications)
      .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
      .where(eq(schema.applications.userId, userId)),
    db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, userId) }),
    db.query.jobReports.findMany({ where: eq(schema.jobReports.userId, userId) }),
  ]);
  const ids = applications.map((a) => a.application.id);
  const [events, emails] = ids.length
    ? await Promise.all([
        db.query.applicationEvents.findMany({ where: inArray(schema.applicationEvents.applicationId, ids) }),
        db.query.inboundEmails.findMany({ where: inArray(schema.inboundEmails.applicationId, ids) }),
      ])
    : [[], []];
  return {
    diekspor_pada: new Date().toISOString(),
    akun: user,
    profil: profile,
    preferensi: preferences,
    cv: resumes,
    persetujuan: consents,
    rekomendasi: matches,
    lamaran: applications.map(({ application, ...job }) => ({
      ...job,
      ...application,
      riwayat: events.filter((e) => e.applicationId === application.id),
      balasan: emails.filter((e) => e.applicationId === application.id),
    })),
    telegram,
    laporan: reports,
  };
}

/**
 * Menghapus akun beserta seluruh datanya. Baris database hilang saat itu juga; berkas CV
 * dihapus lewat antrean yang mengulang bila gagal, jauh di bawah batas 30 hari.
 */
export async function deleteAccount(userId: string) {
  await withTx(async (tx) => {
    const files = await tx.select({ key: schema.resumes.storageKey }).from(schema.resumes).where(eq(schema.resumes.userId, userId));
    for (const { key } of files) await enqueue("hapus_berkas", { key }, { tx, dedupeKey: `hapus:${key}` });

    const apps = tx.select({ id: schema.applications.id }).from(schema.applications).where(eq(schema.applications.userId, userId));
    // Dihapus satu per satu supaya tidak bergantung pada pengaturan foreign key di server.
    await tx.delete(schema.notifications).where(eq(schema.notifications.userId, userId));
    await tx.delete(schema.inboundEmails).where(inArray(schema.inboundEmails.applicationId, apps));
    await tx.delete(schema.applicationEvents).where(inArray(schema.applicationEvents.applicationId, apps));
    await tx.delete(schema.applications).where(eq(schema.applications.userId, userId));
    await tx.delete(schema.matches).where(eq(schema.matches.userId, userId));
    await tx.update(schema.jobReports).set({ userId: null }).where(eq(schema.jobReports.userId, userId));
    const ownJobs = tx.select({ id: schema.jobs.id }).from(schema.jobs).where(eq(schema.jobs.ownerUserId, userId));
    await tx.delete(schema.jobReports).where(inArray(schema.jobReports.jobId, ownJobs));
    await tx.delete(schema.jobs).where(eq(schema.jobs.ownerUserId, userId));
    await tx.delete(schema.profiles).where(eq(schema.profiles.userId, userId));
    await tx.delete(schema.preferences).where(eq(schema.preferences.userId, userId));
    await tx.delete(schema.resumes).where(eq(schema.resumes.userId, userId));
    await tx.delete(schema.telegramLinks).where(eq(schema.telegramLinks.userId, userId));
    await tx.delete(schema.telegramLinkTokens).where(eq(schema.telegramLinkTokens.userId, userId));
    await tx.delete(schema.aiUsage).where(eq(schema.aiUsage.userId, userId));
    await tx.delete(schema.consents).where(eq(schema.consents.userId, userId));
    await tx.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
    await tx.delete(schema.accounts).where(eq(schema.accounts.userId, userId));
    await tx.delete(schema.users).where(eq(schema.users.id, userId));
  });
}
