import { z } from "zod";
import type { JobTypeId } from "../constants/options";
import { detectJobType } from "./normalize";
import { getJson } from "./request";
import type { RawJob } from "./types";

// API publik gratis berisi lowongan remote. Keduanya mewajibkan sumber disebut dengan tautan
// dan pelamar diarahkan ke tautan asli, jadi lowongannya selalu memakai mode lamar terbantu.

const PERIOD: Record<string, string> = {
  hourly: "per jam",
  daily: "per hari",
  weekly: "per minggu",
  monthly: "per bulan",
  annual: "per tahun",
  yearly: "per tahun",
};
const MONTHS: Record<string, number> = { monthly: 1, annual: 12, yearly: 12 };

type Pay = { currency?: string | null; period?: string | null; min?: number | null; max?: number | null };

/** Rupiah diubah ke per bulan. Mata uang lain ditulis apa adanya, tidak dikonversi dengan kurs tebakan. */
export function describePay({ currency, period, min, max }: Pay): Pick<RawJob, "salaryMin" | "salaryMax" | "salaryNote"> {
  const low = min || max;
  const high = max || min;
  if (!low || !high || !currency || !period || !PERIOD[period]) return {};
  if (currency === "IDR" && MONTHS[period]) {
    return { salaryMin: Math.round(low / MONTHS[period]), salaryMax: Math.round(high / MONTHS[period]) };
  }
  const amount = [...new Set([low, high])].map((v) => v.toLocaleString("id-ID")).join("–");
  return { salaryNote: `${currency} ${amount} ${PERIOD[period]}` };
}

const date = (value: number | string | null | undefined) => (value ? new Date(typeof value === "number" ? value * 1000 : value) : null);

// --- Himalayas -------------------------------------------------------------------

const himalayasSchema = z.object({
  jobs: z.array(
    z.object({
      title: z.string(),
      companyName: z.string(),
      employmentType: z.string().nullish(),
      minSalary: z.number().nullish(),
      maxSalary: z.number().nullish(),
      salaryPeriod: z.string().nullish(),
      currency: z.string().nullish(),
      locationRestrictions: z.array(z.string()).nullish(),
      description: z.string().nullish(),
      pubDate: z.number().nullish(),
      expiryDate: z.number().nullish(),
      applicationLink: z.string(),
      guid: z.string(),
    }),
  ),
});

const HIMALAYAS_TYPE: Record<string, JobTypeId> = {
  "Full Time": "penuh_waktu",
  "Part Time": "lepas",
  Contractor: "kontrak",
  Temporary: "kontrak",
  Intern: "magang",
};

/** Himalayas berbahasa Inggris. Posisi yang namanya khas Indonesia dicari dengan padanannya. */
const ENGLISH: Record<string, string> = {
  "Accounting Staff": "accountant",
  "Finance Staff": "finance",
  "Tax Staff": "tax",
  Sekretaris: "executive assistant",
  "HR Staff": "human resources",
  "General Affair": "office manager",
  "Legal Staff": "legal",
  "Operations Staff": "operations",
  Arsitek: "architect",
  "Operator Produksi": "production operator",
  Guru: "teacher",
  Perawat: "nurse",
  Apoteker: "pharmacist",
  Dokter: "doctor",
  "Hotel Staff": "hotel",
  "Store Crew": "retail",
};

const RECENT_PAGES = 3;
const MAX_TERMS = 12;

const reach = (countries: string[]) => {
  if (!countries.length) return "Seluruh dunia";
  return countries.length === 1 ? countries[0] : `Indonesia dan ${countries.length - 1} negara lain`;
};

/** Lowongan remote yang terbuka untuk pelamar di Indonesia: yang terbaru, ditambah posisi yang diminati pengguna. */
export async function fetchHimalayas(titles: string[], includeRecent: boolean): Promise<RawJob[]> {
  const terms = [...new Set(titles.map((title) => ENGLISH[title] ?? title))].slice(0, MAX_TERMS);
  const searches = [
    ...terms.map((q) => new URLSearchParams({ country: "ID", q })),
    ...(includeRecent ? Array.from({ length: RECENT_PAGES }, (_, i) => new URLSearchParams({ country: "ID", sort: "recent", page: String(i + 1) })) : []),
  ];
  const jobs = new Map<string, RawJob>();
  for (const search of searches) {
    let page: z.output<typeof himalayasSchema>;
    try {
      page = await getJson(himalayasSchema, `https://himalayas.app/jobs/api/search?${search}`);
    } catch (error) {
      // Kuota tanpa kunci dipakai bersama semua pemanggil. Yang sudah didapat tetap disimpan.
      if (jobs.size) break;
      throw error;
    }
    for (const job of page.jobs) {
      const countries = job.locationRestrictions ?? [];
      if (countries.length && !countries.includes("Indonesia")) continue;
      jobs.set(job.guid, {
        externalId: job.guid,
        title: job.title,
        company: job.companyName,
        location: reach(countries),
        workMode: "remote",
        jobType: HIMALAYAS_TYPE[job.employmentType ?? ""] ?? null,
        description: job.description ?? "",
        url: job.applicationLink,
        applyOnSite: true,
        postedAt: date(job.pubDate),
        expiresAt: date(job.expiryDate),
        ...describePay({ currency: job.currency, period: job.salaryPeriod, min: job.minSalary, max: job.maxSalary }),
      });
    }
  }
  return [...jobs.values()];
}

// --- Jobicy ----------------------------------------------------------------------

const jobicySchema = z.object({
  nextCursor: z.union([z.string(), z.number()]).nullish(),
  jobs: z.array(
    z.object({
      id: z.union([z.string(), z.number()]).transform(String),
      url: z.string(),
      jobTitle: z.string(),
      companyName: z.string(),
      jobType: z.array(z.string()).nullish(),
      jobGeo: z.string().nullish(),
      jobDescription: z.string().nullish(),
      pubDate: z.string().nullish(),
      expiryDate: z.string().nullish(),
      salaryMin: z.number().nullish(),
      salaryMax: z.number().nullish(),
      salaryCurrency: z.string().nullish(),
      salaryPeriod: z.string().nullish(),
    }),
  ),
});

const MAX_PAGES = 20;

/** Null bila wilayahnya tidak mencakup Indonesia, misalnya khusus Filipina. */
function jobicyReach(geo: string) {
  if (/anywhere|worldwide/i.test(geo)) return "Seluruh dunia";
  if (/indonesia/i.test(geo)) return "Indonesia";
  return /\bAPAC\b|\bAsia\b/i.test(geo) ? "Asia Pasifik" : null;
}

/** Selalu daftar lengkap atau galat, sehingga lowongan yang hilang dari hasil berarti sudah ditutup. */
export async function fetchJobicy(): Promise<RawJob[]> {
  const jobs = new Map<string, RawJob>();
  for (const geo of ["anywhere", "apac"]) {
    let cursor: string | null = null;
    for (let page = 1; ; page++) {
      if (page > MAX_PAGES) throw new Error("Daftar Jobicy lebih panjang dari perkiraan");
      const query = new URLSearchParams({ count: "100", geo, ...(cursor ? { cursor } : {}) });
      const body: z.output<typeof jobicySchema> = await getJson(jobicySchema, `https://jobicy.com/api/jobs?${query}`);
      for (const job of body.jobs) {
        const location = jobicyReach(job.jobGeo ?? "");
        if (!location) continue;
        jobs.set(job.id, {
          externalId: job.id,
          title: job.jobTitle,
          company: job.companyName,
          location,
          workMode: "remote",
          jobType: detectJobType((job.jobType ?? []).join(" ")),
          description: job.jobDescription ?? "",
          url: job.url,
          applyOnSite: true,
          postedAt: date(job.pubDate),
          expiresAt: date(job.expiryDate),
          ...describePay({ currency: job.salaryCurrency, period: job.salaryPeriod, min: job.salaryMin, max: job.salaryMax }),
        });
      }
      cursor = body.nextCursor ? String(body.nextCursor) : null;
      if (!cursor) break;
    }
  }
  return [...jobs.values()];
}
