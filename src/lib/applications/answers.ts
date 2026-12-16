import { EDUCATION_OPTIONS, labelOf } from "../constants/options";
import type { schema } from "../db/client";
import { formatSalary } from "../format";

type Profile = typeof schema.profiles.$inferSelect;
type Preferences = typeof schema.preferences.$inferSelect;

/** Ringkasan jawaban untuk formulir di situs asal. Hanya dari data yang dikonfirmasi pengguna. */
export function buildAnswers(profile: Profile, prefs: Preferences) {
  const years = profile.experienceYears;
  const latest = profile.experiences[0];
  return [
    { label: "Nama lengkap", value: profile.fullName },
    { label: "Email", value: profile.email },
    { label: "Nomor telepon", value: profile.phone },
    { label: "Domisili", value: profile.city },
    { label: "Pendidikan terakhir", value: labelOf(EDUCATION_OPTIONS, profile.educationLevel ?? prefs.minEducation) },
    { label: "Total pengalaman", value: years > 0 ? `${years.toLocaleString("id-ID")} tahun` : "Belum ada" },
    { label: "Pekerjaan terakhir", value: latest ? [latest.title, latest.company].filter(Boolean).join(" di ") : "" },
    { label: "Ekspektasi gaji", value: prefs.salaryMax ? formatSalary(prefs.salaryMin, prefs.salaryMax) : "" },
    { label: "Keahlian utama", value: profile.skills.slice(0, 8).join(", ") },
  ].filter((a) => a.value);
}
