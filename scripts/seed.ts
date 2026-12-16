import { eq } from "drizzle-orm";
import { db, libsql, schema } from "../src/lib/db/client";
import { env, localMode } from "../src/lib/env";
import { enqueueMatchAll, upsertJobs } from "../src/lib/jobs/sync";
import type { RawJob } from "../src/lib/jobs/types";
import { DAY } from "../src/lib/time";
import { DEMO_JOBS } from "./demo-jobs";

type NewSource = typeof schema.jobSources.$inferInsert;

/** Uji browser memakai --tanpa-api supaya tidak memanggil layanan luar. */
const offline = process.argv.includes("--tanpa-api");

/** Sumber bawaan. Yang aktif wajib punya catatan izin, basis data menolak selain itu. */
const SOURCES: NewSource[] = [
  {
    id: "manual",
    name: "Input admin",
    type: "manual",
    permissionRef: "Lowongan diperiksa admin sebelum tayang, berdasarkan izin perusahaan",
    isEnabled: true,
  },
  {
    id: "tautan",
    name: "Tautan pengguna",
    type: "tautan_pengguna",
    permissionRef: "Dikirim sendiri oleh pengguna dan hanya terlihat oleh pengirimnya",
    isEnabled: true,
  },
  // Syarat kedua API ini diperiksa pada 16 Desember 2026.
  {
    id: "himalayas",
    name: "Himalayas",
    type: "himalayas",
    permissionRef: "Syarat API Himalayas pasal 113: boleh ditampilkan di situs sendiri, termasuk komersial, dengan kredit. https://himalayas.app/terms",
    isEnabled: !offline,
  },
  {
    id: "jobicy",
    name: "Jobicy",
    type: "jobicy",
    permissionRef: "API publik gratis Jobicy dengan kredit dan tautan ke lowongan asal. https://jobi.cy/apidocs",
    isEnabled: !offline,
  },
  {
    id: "jooble",
    name: "Jooble",
    type: "jooble",
    permissionRef: env.JOOBLE_API_KEY ? "Kunci API resmi Jooble, https://jooble.org/api/about" : null,
    isEnabled: Boolean(env.JOOBLE_API_KEY),
  },
  {
    id: "jobstreet",
    name: "JobStreet",
    type: "jobstreet",
    permissionRef: "Pemilik aplikasi mengonfirmasi izin penggunaan dan penyimpanan data; actor komunitas Apify: https://apify.com/easyapi/jobstreet-job-scraper",
    isEnabled: false,
    syncIntervalMinutes: 360,
  },
  {
    id: "careerjet",
    name: "Careerjet",
    type: "careerjet",
    // Syaratnya melarang menyimpan lowongan ke database sendiri dan mewajibkan IP tetap, jadi perlu izin tertulis dulu.
    permissionRef: null,
    isEnabled: false,
  },
  // Belum ada perjanjian, jadi tetap nonaktif dan tidak pernah ditarik.
  ...["Glints", "Dealls"].map((name) => ({
    id: name.toLowerCase(),
    name,
    type: "kemitraan" as const,
    permissionRef: null,
    isEnabled: false,
  })),
];

const isLocalFile = env.TURSO_DATABASE_URL.startsWith("file:");
/** Lowongan fiktif hanya untuk berkas lokal. Database lain harus memintanya dengan --contoh. */
const wantsDemo = localMode && (isLocalFile || process.argv.includes("--contoh"));

async function main() {
  console.log(`Database: ${env.TURSO_DATABASE_URL}`);
  for (const source of SOURCES) {
    const current = await db.query.jobSources.findFirst({ where: eq(schema.jobSources.id, source.id) });
    if (!current) await db.insert(schema.jobSources).values(source);
    else if (source.id === "jobstreet" && current.type === "kemitraan") {
      await db
        .update(schema.jobSources)
        .set({ type: "jobstreet", permissionRef: source.permissionRef, isEnabled: false, syncIntervalMinutes: 360 })
        .where(eq(schema.jobSources.id, source.id));
    }
    // Kunci API yang baru diisi mengaktifkan sumber yang belum pernah diberi izin.
    else if (source.isEnabled && !current.isEnabled && !current.permissionRef) {
      await db.update(schema.jobSources).set({ permissionRef: source.permissionRef, isEnabled: true }).where(eq(schema.jobSources.id, source.id));
    }
  }
  if (!localMode) {
    await db.update(schema.jobSources).set({ isEnabled: false }).where(eq(schema.jobSources.id, "contoh"));
  }
  console.log(`Sumber lowongan siap: ${SOURCES.filter((s) => s.isEnabled).map((s) => s.name).join(", ")}`);

  if (wantsDemo) {
    await db
      .insert(schema.jobSources)
      .values({ id: "contoh", name: "Data contoh", type: "manual", permissionRef: "Lowongan fiktif untuk mode lokal", isEnabled: true })
      .onConflictDoNothing();
    const now = Date.now();
    const raws: RawJob[] = DEMO_JOBS.map(({ daysAgo, openDays, ...job }) => ({
      ...job,
      postedAt: new Date(now - daysAgo * DAY),
      expiresAt: new Date(now + openDays * DAY),
    }));
    const ids = await upsertJobs("contoh", raws);
    await enqueueMatchAll();
    console.log(`Lowongan contoh: ${ids.length}. Semua perusahaannya fiktif.`);
  }
  if (localMode && !wantsDemo) {
    console.log("Lowongan contoh dilewati karena database ini bukan berkas lokal. Untuk menambahkannya: npm run db:seed -- --contoh");
  }
  libsql.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
