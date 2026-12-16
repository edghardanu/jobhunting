import { labelOf, WORK_MODE_OPTIONS, type WorkModeId } from "./constants/options";
import type { MatchReasons } from "./matching/types";

/** "Jakarta (hybrid)", dipakai di web dan pesan bot. */
export function placeLine(job: { location: string; workMode: WorkModeId | null }) {
  const mode = labelOf(WORK_MODE_OPTIONS, job.workMode).toLowerCase();
  const place = job.location || (job.workMode === "remote" ? "Remote" : "Lokasi tidak disebutkan");
  return mode && place.toLowerCase() !== mode ? `${place} (${mode})` : place;
}

/** "Cocok: React, TypeScript. Kurang: GraphQL" */
export function skillLine({ matchedSkills, missingSkills, highlights }: MatchReasons) {
  const parts = [
    matchedSkills.length ? `Cocok: ${matchedSkills.slice(0, 3).join(", ")}` : (highlights[0] ?? ""),
    missingSkills.length ? `Kurang: ${missingSkills.slice(0, 2).join(", ")}` : "",
  ];
  return parts.filter(Boolean).join(". ");
}

/** Kenapa sebuah lowongan tidak masuk rekomendasi. */
export const BLOCK_LABEL: Record<string, string> = {
  diblokir: "Lowongan ini diblokir karena mencurigakan.",
  tidak_aktif: "Lowongan ini sudah ditutup.",
  daftar_hitam: "Perusahaan ini ada di daftar yang Anda hindari.",
  lokasi: "Lokasi atau mode kerjanya di luar preferensi Anda.",
  jenis_kerja: "Jenis kerjanya di luar preferensi Anda.",
  pendidikan: "Syarat pendidikannya lebih tinggi dari yang Anda isi.",
  pengalaman: "Syarat pengalamannya lebih tinggi dari yang Anda isi.",
};

/** Sumber yang syarat API-nya mewajibkan kredit bertautan, berdasarkan nama sumbernya. */
export const SOURCE_SITES: Record<string, string> = {
  Himalayas: "https://himalayas.app",
  Jobicy: "https://jobicy.com",
  Jooble: "https://id.jooble.org",
  JobStreet: "https://id.jobstreet.com",
};
