import { and, count, desc, eq, isNull, lt, ne } from "drizzle-orm";
import { MAX_CV_BYTES } from "../constants/options";
import { db, schema } from "../db/client";
import { withTx } from "../db/tx";
import { AppError, notFound } from "../errors";
import { createId, sha256 } from "../ids";
import { reportError } from "../log";
import { enqueue } from "../queue/queue";
import { storage } from "../storage";
import { DAY } from "../time";
import { highestEducation, totalExperienceYears } from "./derive";
import { parseCv } from "./parse";
import { PDF_MESSAGE } from "./messages";
import { PdfError, readPdf } from "./pdf";
import { scanWithClamav } from "./scan";
import type { CvExtraction } from "./types";

const MAX_RESUMES = 10;
const r = schema.resumes;

export async function createUpload(userId: string, fileName: string, sizeBytes: number) {
  if (sizeBytes > MAX_CV_BYTES) throw new AppError(413, "terlalu_besar", PDF_MESSAGE.terlalu_besar);
  // Unggahan yang tidak pernah selesai tidak memenuhi kuota versi CV.
  const unfinished = await db.select({ id: r.id, key: r.storageKey }).from(r).where(and(eq(r.userId, userId), eq(r.parseStatus, "menunggu_unggah")));
  for (const { id, key } of unfinished) await discard(id, key);
  const [{ total }] = await db.select({ total: count() }).from(r).where(and(eq(r.userId, userId), isNull(r.archivedAt)));
  if (total >= MAX_RESUMES) {
    throw new AppError(409, "terlalu_banyak_cv", `Maksimal ${MAX_RESUMES} versi CV. Hapus yang lama lalu unggah lagi.`);
  }
  const id = createId();
  const storageKey = `cv/${userId}/${id}.pdf`;
  await db.insert(r).values({
    id,
    userId,
    fileName: fileName.replace(/[\r\n\\/]/g, " ").trim().slice(0, 160) || "CV.pdf",
    storageKey,
    sizeBytes,
  });
  return { resumeId: id, upload: await storage().createUploadUrl(storageKey, sizeBytes) };
}

// Barisnya dihapus lebih dulu supaya potongan yang masih dikirim langsung ditolak.
async function discard(id: string, key: string) {
  await db.delete(r).where(eq(r.id, id));
  await storage()
    .remove(key)
    .catch(() => enqueue("hapus_berkas", { key }, { dedupeKey: `hapus:${key}` }));
}

/** Unggahan yang ditinggalkan lebih dari sehari dibersihkan bersama potongan berkasnya. */
export async function discardAbandonedUploads(now: Date) {
  const rows = await db
    .select({ id: r.id, key: r.storageKey })
    .from(r)
    .where(and(eq(r.parseStatus, "menunggu_unggah"), lt(r.createdAt, new Date(now.getTime() - DAY))))
    .limit(100);
  for (const { id, key } of rows) await discard(id, key);
}

/** Validasi di server setelah unggah (F-10, F-11), lalu pembacaan isi lewat antrean. */
export async function completeUpload(userId: string, resumeId: string) {
  const resume = await db.query.resumes.findFirst({ where: and(eq(r.id, resumeId), eq(r.userId, userId)) });
  if (!resume) throw notFound("Unggahan");
  if (resume.parseStatus !== "menunggu_unggah") return resume;

  const size = await storage().size(resume.storageKey);
  if (size !== null && size > MAX_CV_BYTES) {
    await discard(resume.id, resume.storageKey);
    throw new AppError(413, "terlalu_besar", PDF_MESSAGE.terlalu_besar);
  }
  if (size !== resume.sizeBytes) throw new AppError(409, "belum_terunggah", "Berkas belum terunggah seluruhnya. Coba unggah lagi.");
  const bytes = await storage().read(resume.storageKey);
  try {
    await readPdf(bytes);
  } catch (error) {
    if (!(error instanceof PdfError)) throw error;
    await discard(resume.id, resume.storageKey);
    throw new AppError(422, error.problem, error.message);
  }
  const threat = await scanWithClamav(bytes);
  if (threat) {
    await discard(resume.id, resume.storageKey);
    await reportError("cv.malware", threat);
    throw new AppError(422, "berbahaya", "Berkas ini terdeteksi berbahaya dan sudah dihapus.");
  }
  const [updated] = await db
    .update(r)
    .set({ parseStatus: "membaca", sha256: sha256(bytes), sizeBytes: size })
    .where(and(eq(r.id, resume.id), eq(r.parseStatus, "menunggu_unggah")))
    .returning();
  if (updated) await enqueue("baca_cv", { resumeId }, { dedupeKey: `baca:${resumeId}` });
  return updated ?? resume;
}

/** Profil belum terkonfirmasi diisi otomatis. Profil yang sudah dikonfirmasi tidak ditimpa. */
async function fillProfile(userId: string, resumeId: string, cv: CvExtraction) {
  const existing = await db.query.profiles.findFirst({ where: eq(schema.profiles.userId, userId) });
  if (existing?.confirmedAt) return;
  const user = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
  const values = {
    fullName: cv.fullName || user?.name || "",
    email: cv.email || user?.email || "",
    phone: cv.phone,
    city: cv.city,
    summary: cv.summary,
    skills: cv.skills,
    experiences: cv.experiences,
    educations: cv.educations,
    experienceYears: totalExperienceYears(cv.experiences, new Date()),
    educationLevel: highestEducation(cv.educations),
    sourceResumeId: resumeId,
    updatedAt: new Date(),
  };
  await db
    .insert(schema.profiles)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: schema.profiles.userId, set: values });
}

export async function parseResume(resumeId: string, isLast: boolean) {
  const resume = await db.query.resumes.findFirst({ where: eq(r.id, resumeId) });
  if (!resume || resume.parseStatus !== "membaca") return;
  try {
    const bytes = await storage().read(resume.storageKey);
    const { text } = await readPdf(bytes);
    const result = await parseCv(resume.userId, text, bytes);
    if (!result.ok) {
      await db
        .update(r)
        .set({ parseStatus: "gagal", parseError: "CV ini berupa gambar sehingga teksnya tidak terbaca. Isi datanya sendiri, atau unggah PDF yang teksnya bisa disalin." })
        .where(eq(r.id, resumeId));
      await fillProfile(resume.userId, resumeId, { fullName: "", email: "", phone: "", city: "", summary: "", skills: [], experiences: [], educations: [] });
    } else {
      await fillProfile(resume.userId, resumeId, result.data);
      await db
        .update(r)
        .set({ parseStatus: "selesai", parseError: null, parsedBy: result.by, extracted: result.data })
        .where(eq(r.id, resumeId));
    }
    const active = await db.query.resumes.findFirst({
      where: and(eq(r.userId, resume.userId), eq(r.isActive, true), isNull(r.archivedAt)),
    });
    if (!active) await activateResume(resume.userId, resumeId);
  } catch (error) {
    if (isLast) {
      await db
        .update(r)
        .set({ parseStatus: "gagal", parseError: "CV tidak bisa dibaca. Coba unggah lagi." })
        .where(eq(r.id, resumeId));
    }
    throw error;
  }
}

export const listResumes = (userId: string) =>
  db.query.resumes.findMany({
    where: and(eq(r.userId, userId), isNull(r.archivedAt), ne(r.parseStatus, "menunggu_unggah")),
    orderBy: desc(r.createdAt),
  });

/** F-16: satu versi CV aktif. */
export async function activateResume(userId: string, resumeId: string) {
  await withTx(async (tx) => {
    await tx.update(r).set({ isActive: false }).where(eq(r.userId, userId));
    const changed = await tx
      .update(r)
      .set({ isActive: true })
      .where(and(eq(r.id, resumeId), eq(r.userId, userId), isNull(r.archivedAt)))
      .returning({ id: r.id });
    if (!changed.length) throw notFound("CV");
  });
}

/**
 * CV yang pernah dikirim hanya diarsipkan, karena salinannya menjadi bukti isi lamaran (F-36).
 * CV yang belum pernah dipakai langsung dihapus bersama berkasnya.
 */
export async function removeResume(userId: string, resumeId: string): Promise<"dihapus" | "diarsipkan"> {
  const resume = await db.query.resumes.findFirst({ where: and(eq(r.id, resumeId), eq(r.userId, userId), isNull(r.archivedAt)) });
  if (!resume) throw notFound("CV");
  const [{ total }] = await db
    .select({ total: count() })
    .from(schema.applications)
    .where(and(eq(schema.applications.resumeId, resumeId), ne(schema.applications.status, "dibatalkan")));
  if (resume.isActive) {
    const next = await db.query.resumes.findFirst({
      where: and(eq(r.userId, userId), isNull(r.archivedAt), ne(r.id, resumeId), ne(r.parseStatus, "menunggu_unggah")),
      orderBy: desc(r.createdAt),
    });
    if (!next) throw new AppError(409, "cv_terakhir", "Ini satu-satunya CV Anda. Unggah CV baru dulu, lalu hapus yang ini.");
    await activateResume(userId, next.id);
  }
  if (total > 0) {
    await db.update(r).set({ archivedAt: new Date(), isActive: false }).where(eq(r.id, resumeId));
    return "diarsipkan";
  }
  await db.delete(r).where(eq(r.id, resumeId));
  await enqueue("hapus_berkas", { key: resume.storageKey }, { dedupeKey: `hapus:${resume.storageKey}` });
  return "dihapus";
}
