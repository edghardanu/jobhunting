import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db, schema } from "@/lib/db/client";
import { createId, sha256 } from "@/lib/ids";
import { upsertJobs } from "@/lib/jobs/sync";
import type { RawJob } from "@/lib/jobs/types";
import { runQueue } from "@/lib/queue/queue";
import { PART_BYTES, writePart } from "@/lib/storage/database";
import { makePdf } from "../fixtures";

export const prepareDatabase = () => migrate(db, { migrationsFolder: "./drizzle" });

export async function storeFile(key: string, data: Buffer) {
  for (let part = 0; part * PART_BYTES < data.byteLength; part++) {
    await writePart(key, part, data.subarray(part * PART_BYTES, (part + 1) * PART_BYTES));
  }
}

type Overrides = {
  preferences?: Partial<typeof schema.preferences.$inferInsert>;
  profile?: Partial<typeof schema.profiles.$inferInsert>;
  telegram?: boolean;
};

export async function makeUser(overrides: Overrides = {}) {
  const userId = createId();
  await db.insert(schema.users).values({
    id: userId,
    name: "Rina Putri Lestari",
    email: `${userId}@uji.example`,
    emailVerified: true,
    onboardedAt: new Date(),
  });
  await db.insert(schema.consents).values({ id: createId(), userId, type: "pemrosesan_data", version: "2026-12" });
  const pdf = await makePdf();
  const resumeId = createId();
  const storageKey = `cv/${userId}/${resumeId}.pdf`;
  await storeFile(storageKey, pdf);
  await db.insert(schema.resumes).values({
    id: resumeId,
    userId,
    fileName: "CV Rina.pdf",
    storageKey,
    sizeBytes: pdf.byteLength,
    sha256: sha256(pdf),
    parseStatus: "selesai",
    isActive: true,
  });
  await db.insert(schema.profiles).values({
    userId,
    fullName: "Rina Putri Lestari",
    email: "rina@uji.example",
    phone: "081234567890",
    city: "Jakarta Selatan",
    skills: ["React", "TypeScript", "JavaScript", "Next.js", "CSS"],
    experiences: [{ title: "Frontend Developer", company: "PT Contoh Kreasi", start: "2024-01", end: "sekarang", description: "Membangun dashboard dengan React." }],
    educations: [{ institution: "Universitas Contoh", major: "Teknik Informatika", level: "s1", year: "2023" }],
    experienceYears: 2.5,
    educationLevel: "s1",
    confirmedAt: new Date(),
    ...overrides.profile,
  });
  await db.insert(schema.preferences).values({
    userId,
    jobTitles: ["Frontend Developer"],
    salaryMin: 7_000_000,
    salaryMax: 12_000_000,
    locations: ["Jakarta"],
    workModes: ["hybrid", "remote"],
    minExperience: "1-3",
    minEducation: "s1",
    quietHours: false,
    completedAt: new Date(),
    ...overrides.preferences,
  });
  if (overrides.telegram !== false) {
    await db.insert(schema.telegramLinks).values({ userId, chatId: String(Math.floor(Math.random() * 1e9) + 1) });
  }
  return userId;
}

export async function makeSource() {
  const id = createId();
  await db.insert(schema.jobSources).values({ id, name: "Sumber uji", type: "manual", permissionRef: "Izin uji", isEnabled: true });
  return id;
}

let counter = 0;
export const rawJob = (overrides: Partial<RawJob> = {}): RawJob => ({
  externalId: `uji-${++counter}`,
  title: "Frontend Developer",
  company: `PT Contoh Digital ${counter}`,
  location: "Jakarta Selatan",
  workMode: "hybrid",
  jobType: "penuh_waktu",
  description: "Kami mencari Frontend Developer yang menguasai React, TypeScript, dan GraphQL. Minimal lulusan S1. Pengalaman minimal 2 tahun.",
  salaryMin: 8_000_000,
  salaryMax: 11_000_000,
  applyEmail: `karir@contoh-digital-${counter}.example`,
  ...overrides,
});

export async function makeJob(sourceId: string, overrides: Partial<RawJob> = {}) {
  const [id] = await upsertJobs(sourceId, [rawJob(overrides)]);
  return id;
}

export const drain = async () => {
  while ((await runQueue()) > 0);
};

export const outbox = (channel: "email" | "telegram") =>
  db.query.localOutbox.findMany({ where: eq(schema.localOutbox.channel, channel), orderBy: schema.localOutbox.createdAt });

export const appOf = async (userId: string, jobId?: string) => {
  const rows = await db.query.applications.findMany({ where: eq(schema.applications.userId, userId) });
  return jobId ? rows.find((r) => r.jobId === jobId) : rows[0];
};

export const eventsOf = (applicationId: string) =>
  db.query.applicationEvents.findMany({ where: eq(schema.applicationEvents.applicationId, applicationId), orderBy: schema.applicationEvents.createdAt });
