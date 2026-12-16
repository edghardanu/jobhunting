import { detectCities } from "../constants/cities";
import { educationRank, type EducationId, type JobTypeId, type WorkModeId } from "../constants/options";
import { detectJobSkills } from "../constants/skills";
import { sha256 } from "../ids";
import { normalizeCompany } from "../company";
import { DAY } from "../time";
import { assessJob } from "./fraud";
import type { RawJob } from "./types";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", ndash: "–", mdash: "—", bull: "•" };

export function stripHtml(html: string) {
  return html
    .replace(/<(?:br|\/p|\/li|\/div|\/h\d|\/ul|\/ol)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#?\w+);/g, (m, name: string) => ENTITIES[name] ?? m)
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const MIN_WAGE = 300_000;
const MAX_WAGE = 1_000_000_000;

/** "Rp 8.000.000 - Rp 11.000.000", "8-11 juta", atau "IDR 8,000,000" menjadi rupiah per bulan. */
export function parseSalary(text: string): { min: number | null; max: number | null } {
  const none = { min: null, max: null };
  if (!text || /\$|usd|sgd|myr|eur|€|£/i.test(text)) return none;
  const million = /\b(?:jt|juta|mio|million)\b/i.test(text);
  const values = [...text.matchAll(/\d+(?:[.,]\d+)*/g)]
    .map(([raw]) => {
      const grouped = /^\d{1,3}(?:[.,]\d{3})+$/.test(raw);
      const value = grouped ? Number(raw.replace(/[.,]/g, "")) : Number(raw.replace(",", "."));
      return million && value < 1000 ? value * 1_000_000 : value;
    })
    .filter((v) => v >= MIN_WAGE && v <= MAX_WAGE);
  if (!values.length) return none;
  const divisor = /per\s*tahun|\/\s*(?:tahun|year)|per\s*year|annual|setahun/i.test(text) ? 12 : 1;
  const [a, b] = values.map((v) => Math.round(v / divisor));
  if (b === undefined) {
    if (/hingga|sampai|up to|maks/i.test(text)) return { min: null, max: a };
    return { min: a, max: /mulai|from|min/i.test(text) ? null : a };
  }
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

export function detectWorkMode(text: string): WorkModeId | null {
  if (/\bhybrid\b|\bhibrida\b/i.test(text)) return "hybrid";
  if (/\b(?:remote|wfh|work from home|kerja dari rumah|work from anywhere|wfa)\b/i.test(text)) return "remote";
  if (/\b(?:on-?site|wfo|work from office|di kantor)\b/i.test(text)) return "onsite";
  return null;
}

export function detectJobType(text: string): JobTypeId | null {
  if (/\b(?:magang|internship|intern)\b/i.test(text)) return "magang";
  if (/\b(?:freelance|lepas|freelancer|paruh waktu|part[- ]?time)\b/i.test(text)) return "lepas";
  if (/\b(?:kontrak|contract|pkwt|temporary)\b/i.test(text)) return "kontrak";
  if (/\b(?:full[- ]?time|penuh waktu|permanent|tetap|pkwtt)\b/i.test(text)) return "penuh_waktu";
  return null;
}

export function detectMinExperience(text: string): number | null {
  const years = "(?:tahun|thn|th|years?|yrs?)";
  const patterns = [
    new RegExp(`(\\d{1,2})\\s*\\+?\\s*(?:(?:-|–|to|sampai|hingga)\\s*\\d{1,2}\\s*)?\\+?\\s*${years}[^.\\n]{0,40}(?:pengalaman|experience)`, "i"),
    new RegExp(`(?:pengalaman|berpengalaman|experience)[^.\\n]{0,40}?(\\d{1,2})\\s*\\+?\\s*(?:(?:-|–|to|sampai|hingga)\\s*\\d{1,2}\\s*)?\\+?\\s*${years}`, "i"),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m && Number(m[1]) <= 25) return Number(m[1]);
  }
  if (/\b(?:fresh ?graduates?|lulusan baru|tanpa pengalaman|no experience)\b/i.test(text)) return 0;
  return null;
}

const EDUCATION_TERMS: [EducationId, RegExp][] = [
  ["sma", /\b(?:SMA|SMK|SMU|SLTA|senior high school|high school)\b/i],
  ["d3", /\b(?:D-?3|DIII|diploma)\b/i],
  ["s1", /\b(?:S-?1|D-?4|DIV|sarjana|bachelor'?s?|undergraduate)\b/i],
  ["s2", /\b(?:S-?2|magister|master'?s(?: degree)?)\b/i],
  ["s3", /\b(?:S-?3|doktor|ph\.?d)\b/i],
];

/** Syarat minimum adalah jenjang terendah yang disebut pada kalimat pendidikan. */
export function detectMinEducation(text: string): EducationId | null {
  const sentences = text
    .split(/[\n;]|\.\s/)
    .filter((s) => /pendidikan|lulusan|minimal|min\.|minimum|education|degree|graduate|ijazah|jurusan|sederajat|diploma|sarjana/i.test(s));
  const found = sentences.flatMap((s) => EDUCATION_TERMS.filter(([, re]) => re.test(s)).map(([id]) => id));
  return found.sort((a, b) => educationRank(a) - educationRank(b))[0] ?? null;
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;

/** Email hanya dianggap alamat lamaran bila kalimatnya mengajak mengirim lamaran. */
export function detectApplyEmail(text: string): string | null {
  for (const sentence of text.split(/\n|(?<=[.!?])\s/)) {
    if (!/kirim|lamar|apply|send|submit|cv|resume|email|e-mail/i.test(sentence)) continue;
    const match = sentence.match(EMAIL)?.[0];
    if (match && !/^(?:no-?reply|privacy|support|info@example)/i.test(match)) return match.toLowerCase();
  }
  return null;
}

export function detectLanguage(text: string): "id" | "en" {
  const count = (re: RegExp) => (text.match(re) ?? []).length;
  const id = count(/\b(?:dan|yang|dengan|untuk|di|kami|anda|memiliki|pengalaman|minimal|kerja|mampu)\b/gi);
  const en = count(/\b(?:and|the|with|for|you|we|our|have|experience|will|your|of)\b/gi);
  return en > id ? "en" : "id";
}

export function dedupeHash(title: string, company: string, city: string) {
  const clean = title.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return sha256(`${clean}|${normalizeCompany(company)}|${city}`).slice(0, 32);
}

const httpsUrl = (value: string | null | undefined) => {
  try {
    const url = new URL(value ?? "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
};

const DEFAULT_LIFETIME = 30 * DAY;

/** Mengubah lowongan mentah menjadi baris tabel jobs. Null bila data wajibnya kosong. */
export function normalizeJob(raw: RawJob, now: Date) {
  const title = stripHtml(raw.title).slice(0, 160);
  const company = stripHtml(raw.company).slice(0, 160);
  if (!title || !company || !raw.externalId) return null;

  const description = stripHtml(raw.description ?? "").slice(0, 12_000);
  const location = stripHtml(raw.location ?? "").slice(0, 160);
  const full = [title, location, description].join("\n");
  const cities = detectCities(location);
  const salary =
    raw.salaryMin || raw.salaryMax
      ? { min: raw.salaryMin ?? null, max: raw.salaryMax ?? null }
      : parseSalary(raw.salaryText ?? "");
  const url = httpsUrl(raw.url);
  const applyEmail = raw.applyOnSite ? null : raw.applyEmail?.trim().toLowerCase() || detectApplyEmail(description);
  if (!applyEmail && !url) return null;

  const postedAt = raw.postedAt && !Number.isNaN(raw.postedAt.getTime()) ? raw.postedAt : now;
  const expiresAt = raw.expiresAt && !Number.isNaN(raw.expiresAt.getTime()) ? raw.expiresAt : new Date(postedAt.getTime() + DEFAULT_LIFETIME);
  const minExperience = raw.minExperience ?? detectMinExperience(full);
  const minEducation = raw.minEducation ?? detectMinEducation(description);
  const fraud = assessJob({ title, company, description, applyEmail, salaryMax: salary.max, minExperience });

  return {
    externalId: raw.externalId.slice(0, 200),
    title,
    company,
    location,
    cities,
    workMode: raw.workMode ?? detectWorkMode([title, location, raw.isSnippet ? "" : description].join("\n")),
    jobType: raw.jobType ?? detectJobType([title, description.slice(0, 600)].join("\n")),
    salaryMin: salary.min,
    salaryMax: salary.max,
    salaryNote: raw.salaryNote ?? null,
    minExperience,
    minEducation,
    description,
    isSnippet: raw.isSnippet ?? false,
    skills: detectJobSkills(title, description).slice(0, 20),
    language: detectLanguage(description || title),
    url,
    applyMethod: applyEmail ? ("email" as const) : ("situs" as const),
    applyTarget: applyEmail ?? url!,
    dedupeHash: dedupeHash(title, company, cities[0] ?? ""),
    moderation: fraud.blocked ? ("diblokir" as const) : ("aktif" as const),
    fraudReasons: fraud.reasons,
    postedAt,
    expiresAt,
  };
}

export type NormalizedJob = NonNullable<ReturnType<typeof normalizeJob>>;
