export const EXPERIENCE_OPTIONS = [
  { id: "0", label: "Belum ada", min: 0, max: 0 },
  { id: "<1", label: "< 1 tahun", min: 0, max: 0.99 },
  { id: "1-3", label: "1–3 tahun", min: 1, max: 3 },
  { id: "3-5", label: "3–5 tahun", min: 3, max: 5 },
  { id: ">5", label: "> 5 tahun", min: 5, max: 60 },
] as const;
export type ExperienceId = (typeof EXPERIENCE_OPTIONS)[number]["id"];

export const EDUCATION_OPTIONS = [
  { id: "sma", label: "SMA/SMK", rank: 1 },
  { id: "d3", label: "D3", rank: 2 },
  { id: "s1", label: "D4/S1", rank: 3 },
  { id: "s2", label: "S2", rank: 4 },
  { id: "s3", label: "S3", rank: 5 },
] as const;
export type EducationId = (typeof EDUCATION_OPTIONS)[number]["id"];

export const WORK_MODE_OPTIONS = [
  { id: "remote", label: "Remote" },
  { id: "hybrid", label: "Hybrid" },
  { id: "onsite", label: "Onsite" },
] as const;
export type WorkModeId = (typeof WORK_MODE_OPTIONS)[number]["id"];

export const JOB_TYPE_OPTIONS = [
  { id: "penuh_waktu", label: "Penuh waktu" },
  { id: "kontrak", label: "Kontrak" },
  { id: "magang", label: "Magang" },
  { id: "lepas", label: "Lepas" },
] as const;
export type JobTypeId = (typeof JOB_TYPE_OPTIONS)[number]["id"];

export const TIMEZONE_OPTIONS = [
  { id: "Asia/Jakarta", label: "WIB (Jakarta)" },
  { id: "Asia/Makassar", label: "WITA (Makassar)" },
  { id: "Asia/Jayapura", label: "WIT (Jayapura)" },
] as const;

export const educationRank = (id: EducationId | null | undefined) =>
  EDUCATION_OPTIONS.find((e) => e.id === id)?.rank ?? 0;

export const labelOf = <T extends string>(
  options: readonly { id: T; label: string }[],
  id: T | null | undefined,
) => options.find((o) => o.id === id)?.label ?? "";

/** Tahun pengalaman menjadi pilihan yang sesuai di formulir. */
export function experienceIdFromYears(years: number): ExperienceId {
  if (years <= 0) return "0";
  if (years < 1) return "<1";
  if (years < 3) return "1-3";
  if (years <= 5) return "3-5";
  return ">5";
}

/**
 * Tahun pengalaman yang dipakai untuk filter. Angka dari CV dipakai bila masih di
 * dalam rentang yang dipilih pengguna; di luar itu, batas rentang yang berlaku.
 */
export function effectiveExperienceYears(id: ExperienceId, cvYears: number | null) {
  const option = EXPERIENCE_OPTIONS.find((o) => o.id === id) ?? EXPERIENCE_OPTIONS[0];
  if (cvYears === null) return option.min;
  return Math.min(option.max, Math.max(option.min, cvYears));
}

export const MAX_CV_BYTES = 10_485_760;
export const MAX_POSITIONS = 5;
export const MAX_CITIES = 5;
export const MAX_DAILY_APPLICATIONS = 10;
export const RECOMMEND_THRESHOLD = 60;
export const AUTO_THRESHOLD = 80;
export const CONSENT_VERSION = "2026-12";

export const FEEDBACK_REASONS = [
  { id: "posisi", label: "Posisinya tidak sesuai" },
  { id: "keahlian", label: "Keahliannya tidak cocok" },
  { id: "pengalaman", label: "Levelnya tidak pas" },
  { id: "gaji", label: "Gajinya tidak cocok" },
  { id: "lokasi", label: "Lokasi atau mode kerja tidak cocok" },
] as const;
export type FeedbackReasonId = (typeof FEEDBACK_REASONS)[number]["id"];

export const REPORT_REASONS = [
  { id: "minta_biaya", label: "Meminta biaya atau transfer" },
  { id: "palsu", label: "Lowongan atau perusahaan palsu" },
  { id: "kedaluwarsa", label: "Lowongan sudah ditutup" },
  { id: "tidak_pantas", label: "Isi menyesatkan atau diskriminatif" },
] as const;
