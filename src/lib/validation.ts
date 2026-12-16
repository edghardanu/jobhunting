import { z } from "zod";
import {
  AUTO_THRESHOLD,
  EDUCATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  FEEDBACK_REASONS,
  JOB_TYPE_OPTIONS,
  MAX_CITIES,
  MAX_DAILY_APPLICATIONS,
  MAX_POSITIONS,
  REPORT_REASONS,
  TIMEZONE_OPTIONS,
  WORK_MODE_OPTIONS,
} from "./constants/options";
import { educationItemSchema, experienceItemSchema } from "./cv/types";

/** Skema yang sama dipakai formulir di klien dan endpoint di server. */

const ids = <T extends string>(options: readonly { id: T }[]) => options.map((o) => o.id) as [T, ...T[]];
const text = (max: number) => z.string().trim().max(max, `Maksimal ${max} karakter.`);
const uniqueList = (max: number, length: number) =>
  z.array(text(length).min(1)).max(max).transform((v) => [...new Set(v)]);

export const experienceId = z.enum(ids(EXPERIENCE_OPTIONS));
export const educationId = z.enum(ids(EDUCATION_OPTIONS));
export const workModeId = z.enum(ids(WORK_MODE_OPTIONS));
export const jobTypeId = z.enum(ids(JOB_TYPE_OPTIONS));

const salary = z.number({ error: "Isi dengan angka." }).int("Isi tanpa desimal.").min(0).max(1_000_000_000, "Angkanya terlalu besar.");

const preferenceFields = {
  jobTitles: z
    .array(text(80).min(1))
    .min(1, "Pilih minimal 1 minat pekerjaan.")
    .max(MAX_POSITIONS, `Pilih maksimal ${MAX_POSITIONS} minat pekerjaan.`),
  salaryMin: salary,
  salaryMax: salary,
  locations: z.array(text(80).min(1)).max(MAX_CITIES, `Pilih maksimal ${MAX_CITIES} kota.`),
  workModes: z.array(workModeId).min(1, "Pilih minimal 1 mode kerja."),
  jobTypes: z.array(jobTypeId),
  minExperience: experienceId,
  minEducation: educationId,
  companyBlacklist: uniqueList(50, 120),
};

export const preferenceSchema = z
  .object(preferenceFields)
  .refine((p) => p.salaryMax > 0, { path: ["salaryMax"], message: "Isi gaji maksimum." })
  .refine((p) => p.salaryMin <= p.salaryMax, {
    path: ["salaryMax"],
    message: "Gaji maksimum harus sama atau lebih besar dari minimum.",
  })
  .refine((p) => p.locations.length > 0 || p.workModes.every((m) => m === "remote"), {
    path: ["locations"],
    message: "Pilih minimal 1 kota untuk hybrid atau onsite.",
  });
export type PreferenceInput = z.infer<typeof preferenceSchema>;

/** Simpan otomatis saat formulir belum lengkap. */
export const preferenceDraftSchema = z.object({
  ...preferenceFields,
  jobTitles: z.array(text(80).min(1)).max(MAX_POSITIONS),
  workModes: z.array(workModeId),
});

export const automationSchema = z
  .object({
    applyMode: z.enum(["tinjau", "otomatis"]),
    dailyLimit: z.number().int().min(1).max(MAX_DAILY_APPLICATIONS),
    scoreThreshold: z.number().int().min(AUTO_THRESHOLD).max(100),
    quietHours: z.boolean(),
    dailyDigest: z.boolean(),
    paused: z.boolean(),
  })
  .partial();

export const profileSchema = z.object({
  fullName: text(120).min(2, "Isi nama lengkap."),
  email: z.email("Isi email yang benar.").max(200),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^(?:[+\d][\d\s().-]{6,})?$/, "Isi nomor telepon yang benar."),
  city: text(80),
  summary: text(800),
  skills: uniqueList(60, 60),
  experiences: z.array(experienceItemSchema).max(15),
  educations: z.array(educationItemSchema).max(8),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const profileDraftSchema = profileSchema.extend({ fullName: text(120), email: text(200), phone: text(30) });

export const accountSchema = z
  .object({ name: text(120).min(1, "Isi nama."), timezone: z.enum(ids(TIMEZONE_OPTIONS)) })
  .partial();

export const uploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  sizeBytes: z.number().int().positive(),
  mimeType: z.literal("application/pdf", { error: "Hanya PDF yang diterima. Simpan CV sebagai PDF." }),
});

export const jobLinkSchema = z.object({
  url: z.url({ protocol: /^https?$/, error: "Isi tautan lengkap yang diawali https://" }),
  title: text(160).min(3, "Isi posisi."),
  company: text(160).min(2, "Isi nama perusahaan."),
  location: text(160),
  workMode: workModeId.nullable(),
  description: text(12_000).min(40, "Tempel deskripsi lowongan, minimal 40 karakter, supaya bisa dicocokkan."),
});

export const feedbackSchema = z.object({
  action: z.enum(["simpan", "batal_simpan", "lewati", "tidak_relevan"]),
  reason: z.enum(ids(FEEDBACK_REASONS)).optional(),
});

export const reportSchema = z.object({ reason: z.enum(ids(REPORT_REASONS)), note: text(500).default("") });

export const applicationActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["setujui", "batalkan", "sudah_dilamar", "kirim_ulang"]) }),
  z.object({ action: z.literal("status"), status: z.enum(["diproses", "diterima", "ditolak"]), note: text(300).default("") }),
]);

export const letterSchema = z.object({
  text: z.string().trim().min(50, "Surat terlalu pendek.").max(6000, "Surat terlalu panjang."),
});

export const sourceSchema = z
  .object({
    permissionRef: text(500),
    isEnabled: z.boolean(),
    syncIntervalMinutes: z.number().int().min(60).max(10_080),
  })
  .partial();

export const newFeedSchema = z
  .object({
    name: text(120).min(2, "Isi nama sumber."),
    permissionRef: text(500).min(5, "Isi catatan izin."),
    format: z.enum(["json", "greenhouse", "lever"]),
    target: text(500).min(1, "Isi URL feed atau nama board."),
    company: text(160),
  })
  .refine((f) => f.format !== "json" || /^https:\/\//.test(f.target), { path: ["target"], message: "URL feed harus diawali https://" });

export const adminJobSchema = z
  .object({
    title: text(160).min(3, "Isi posisi."),
    company: text(160).min(2, "Isi nama perusahaan."),
    location: text(160),
    description: text(12_000).min(40, "Isi deskripsi, minimal 40 karakter."),
    applyEmail: z.union([z.literal(""), z.email("Isi email yang benar.")]),
    url: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Isi tautan yang benar." })]),
    salaryMin: salary.nullable(),
    salaryMax: salary.nullable(),
    workMode: workModeId.nullable(),
    jobType: jobTypeId.nullable(),
    minExperience: z.number().min(0).max(40).nullable(),
    minEducation: educationId.nullable(),
    expiresInDays: z.number().int().min(1).max(120),
    verified: z.literal(true, { error: "Pastikan perusahaan sudah diverifikasi." }),
  })
  .refine((j) => j.applyEmail || j.url, { path: ["applyEmail"], message: "Isi email lamaran atau tautan situs asal." });

/** Mengubah ZodError menjadi peta kolom ke pesan untuk ditampilkan di bawah kolomnya. */
export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    out[key] ??= issue.message;
  }
  return out;
}
