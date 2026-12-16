import { similarity, type Embedded } from "../ai/embed";
import { normalizeCompany } from "../company";
import { cityMatches } from "../constants/cities";
import {
  educationRank,
  effectiveExperienceYears,
  type EducationId,
  type ExperienceId,
  type JobTypeId,
  type WorkModeId,
} from "../constants/options";
import { joinNatural } from "../format";
import { titleSimilarity } from "./title";
import {
  COMPONENTS,
  DEFAULT_WEIGHTS,
  type ComponentId,
  type MatchReasons,
  type ScoreComponent,
  type ScoreWeights,
} from "./types";

export type Candidate = {
  userId: string;
  jobTitles: string[];
  salaryMin: number;
  salaryMax: number;
  locations: string[];
  workModes: WorkModeId[];
  jobTypes: JobTypeId[];
  minExperience: ExperienceId;
  minEducation: EducationId;
  companyBlacklist: string[];
  skills: string[];
  experienceTitles: string[];
  cvExperienceYears: number | null;
  embedding: Embedded | null;
  weights: ScoreWeights | null;
};

export type JobForMatch = {
  id: string;
  title: string;
  company: string;
  cities: string[];
  workMode: WorkModeId | null;
  jobType: JobTypeId | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryNote: string | null;
  minExperience: number | null;
  minEducation: EducationId | null;
  skills: string[];
  expiresAt: Date;
  closedAt: Date | null;
  moderation: "aktif" | "diblokir" | "dibuka_admin";
  ownerUserId: string | null;
  embedding: Embedded | null;
};

export function isBlacklisted(company: string, blacklist: string[]) {
  const name = ` ${normalizeCompany(company)} `;
  return blacklist.some((entry) => {
    const blocked = normalizeCompany(entry);
    return blocked.length > 1 && name.includes(` ${blocked} `);
  });
}

function locationFits(c: Candidate, job: JobForMatch) {
  if (job.workMode === "remote") return c.workModes.includes("remote");
  if (job.workMode && !c.workModes.includes(job.workMode)) return false;
  // Mode tidak disebutkan: anggap perlu hadir, jadi pengguna harus menerima hybrid atau onsite.
  if (!job.workMode && !c.workModes.some((m) => m !== "remote")) return false;
  return job.cities.some((city) => c.locations.some((preferred) => cityMatches(preferred, city)));
}

/**
 * Tahap 1, filter wajib (PRD 5.4). Mengembalikan alasan penolakan atau null bila lolos.
 * Duplikat ditangani pada tingkat daftar di run.ts.
 */
export function mandatoryFilter(c: Candidate, job: JobForMatch, now: Date): string | null {
  if (job.ownerUserId && job.ownerUserId !== c.userId) return "milik_pengguna_lain";
  if (job.moderation === "diblokir") return "diblokir";
  if (job.closedAt || job.expiresAt <= now) return "tidak_aktif";
  if (isBlacklisted(job.company, c.companyBlacklist)) return "daftar_hitam";
  if (!locationFits(c, job)) return "lokasi";
  if (c.jobTypes.length && job.jobType && !c.jobTypes.includes(job.jobType)) return "jenis_kerja";
  if (job.minEducation && educationRank(job.minEducation) > educationRank(c.minEducation)) return "pendidikan";
  if (job.minExperience !== null && job.minExperience > effectiveExperienceYears(c.minExperience, c.cvExperienceYears)) {
    return "pengalaman";
  }
  return null;
}

type Part = { ratio: number; note: string };

function scoreSkills(c: Candidate, job: JobForMatch) {
  const owned = new Set(c.skills.map((s) => s.toLowerCase()));
  const matched = job.skills.filter((s) => owned.has(s.toLowerCase()));
  const missing = job.skills.filter((s) => !owned.has(s.toLowerCase()));
  const part: Part = job.skills.length
    ? { ratio: matched.length / job.skills.length, note: `${matched.length} dari ${job.skills.length} keahlian sesuai` }
    : { ratio: 0.5, note: "Lowongan tidak merinci keahlian" };
  return { part, matched, missing };
}

function scorePosition(c: Candidate, job: JobForMatch): Part {
  const best = c.jobTitles
    .map((title) => ({ title, value: titleSimilarity(title, job.title) }))
    .sort((a, b) => b.value - a.value)[0];
  const semantic = similarity(c.embedding, job.embedding) ?? 0;
  const ratio = Math.max(best?.value ?? 0, semantic);
  const note =
    best && best.value >= 0.9 ? `Sesuai minat ${best.title}` : ratio >= 0.5 ? "Mirip dengan posisi yang Anda minati" : "Agak jauh dari posisi yang Anda minati";
  return { ratio, note };
}

function scoreExperience(c: Candidate, job: JobForMatch): Part {
  const years = effectiveExperienceYears(c.minExperience, c.cvExperienceYears);
  const required = job.minExperience;
  const related = c.experienceTitles.length
    ? Math.max(...c.experienceTitles.map((t) => titleSimilarity(t, job.title)))
    : (required ?? 0) <= 0
      ? 0.6
      : 0.3;
  const fit = required === null ? 0.7 : years > required + 6 ? 0.7 : 1;
  const note =
    required === null
      ? "Syarat pengalaman tidak disebutkan"
      : required <= 0
        ? "Terbuka untuk lulusan baru"
        : `Minimal ${required} tahun, terpenuhi`;
  return { ratio: 0.5 * fit + 0.5 * related, note };
}

function scoreSalary(c: Candidate, job: JobForMatch): Part {
  const top = job.salaryMax ?? job.salaryMin;
  if (!top) return { ratio: 0.5, note: job.salaryNote ? "Gaji dalam mata uang asing, tidak dibandingkan" : "Gaji tidak disebutkan" };
  if (!c.salaryMin || top >= c.salaryMin) return { ratio: 1, note: "Masuk range gaji Anda" };
  return { ratio: Math.max(0, 1 - (2 * (c.salaryMin - top)) / c.salaryMin), note: "Di bawah gaji minimum Anda" };
}

function scoreLocation(job: JobForMatch): Part {
  if (job.workMode === "remote") return { ratio: 1, note: "Remote" };
  if (!job.workMode) return { ratio: 0.8, note: "Lokasi cocok, mode kerja tidak disebutkan" };
  return { ratio: 1, note: "Lokasi dan mode kerja cocok" };
}

/** Membulatkan poin dengan jumlah maksimum tetap 100. */
export function normalizeWeights(weights: ScoreWeights | null): ScoreWeights {
  if (!weights) return DEFAULT_WEIGHTS;
  const total = COMPONENTS.reduce((sum, id) => sum + weights[id], 0);
  const scaled = COMPONENTS.map((id) => ({ id, exact: (weights[id] / total) * 100 }));
  const result = Object.fromEntries(scaled.map((s) => [s.id, Math.floor(s.exact)])) as ScoreWeights;
  let left = 100 - COMPONENTS.reduce((sum, id) => sum + result[id], 0);
  for (const s of scaled.sort((a, b) => (b.exact % 1) - (a.exact % 1))) {
    if (left-- <= 0) break;
    result[s.id]++;
  }
  return result;
}

/** Tahap 2, skor 0–100 dengan lima komponen. */
export function scoreJob(c: Candidate, job: JobForMatch): { score: number; reasons: MatchReasons } {
  const weights = normalizeWeights(c.weights);
  const skills = scoreSkills(c, job);
  const parts: Record<ComponentId, Part> = {
    keahlian: skills.part,
    posisi: scorePosition(c, job),
    pengalaman: scoreExperience(c, job),
    gaji: scoreSalary(c, job),
    lokasi: scoreLocation(job),
  };
  const components: ScoreComponent[] = COMPONENTS.map((id) => ({
    id,
    points: Math.round(parts[id].ratio * weights[id]),
    max: weights[id],
    note: parts[id].note,
  }));

  const highlights: string[] = [];
  if (skills.matched.length) highlights.push(`${joinNatural(skills.matched.slice(0, 3))} sesuai`);
  if (parts.posisi.ratio >= 0.5) highlights.push(parts.posisi.note);
  if (parts.gaji.ratio === 1) highlights.push(parts.gaji.note);
  if (!highlights.length) highlights.push(parts.lokasi.note);

  return {
    // Dijumlah dari poin yang tampil supaya rinciannya selalu cocok dengan totalnya.
    score: components.reduce((sum, part) => sum + part.points, 0),
    reasons: { components, matchedSkills: skills.matched, missingSkills: skills.missing, highlights },
  };
}

/**
 * Umpan balik "tidak relevan": komponen yang dikeluhkan mendapat bobot lebih besar,
 * dibatasi antara setengah dan dua kali bobot awal.
 */
export function adjustWeights(current: ScoreWeights | null, reason: ComponentId): ScoreWeights {
  const base = current ?? DEFAULT_WEIGHTS;
  const next = { ...base, [reason]: base[reason] * 1.15 };
  const total = COMPONENTS.reduce((sum, id) => sum + next[id], 0);
  return Object.fromEntries(
    COMPONENTS.map((id) => [
      id,
      Math.min(DEFAULT_WEIGHTS[id] * 2, Math.max(DEFAULT_WEIGHTS[id] / 2, (next[id] / total) * 100)),
    ]),
  ) as ScoreWeights;
}
