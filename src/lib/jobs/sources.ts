import { z } from "zod";
import type { schema } from "../db/client";
import { env } from "../env";
import { NonRetryableSourceError } from "./source-error";
import { fetchHimalayas, fetchJobicy } from "./remote";
import { getJson } from "./request";
import type { RawJob } from "./types";

type Source = typeof schema.jobSources.$inferSelect;
export type SearchQuery = { keywords: string; location: string };

/** Data pengguna yang memicu pencarian. Wajib untuk Careerjet. */
export type Trigger = { ip: string; userAgent: string };

export type FetchContext = { queries: SearchQuery[]; trigger: Trigger | null };

// --- Jooble --------------------------------------------------------------------

const joobleSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.union([z.string(), z.number()]).transform(String),
      title: z.string(),
      company: z.string().nullish(),
      location: z.string().nullish(),
      snippet: z.string().nullish(),
      salary: z.string().nullish(),
      type: z.string().nullish(),
      link: z.string(),
      updated: z.string().nullish(),
    }),
  ),
});

async function responseError(provider: string, response: Response, secret?: string) {
  const body = (await response.text()).trim().replace(/\s+/g, " ");
  const safeBody = secret ? body.replaceAll(secret, "[redacted]") : body;
  return new Error(`${provider} menjawab ${response.status}${safeBody ? `: ${safeBody.slice(0, 300)}` : ""}`);
}

async function throwProviderError(provider: string, response: Response, secret?: string): Promise<never> {
  const error = await responseError(provider, response, secret);
  if (response.status >= 400 && response.status < 500 && response.status !== 429) {
    throw new NonRetryableSourceError(error.message);
  }
  throw error;
}

async function fetchJooble({ queries }: FetchContext): Promise<RawJob[]> {
  if (!env.JOOBLE_API_KEY) throw new Error("JOOBLE_API_KEY belum diisi");
  const jobs: RawJob[] = [];
  for (const query of queries) {
    const response = await fetch(`https://jooble.org/api/${env.JOOBLE_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(query),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) await throwProviderError("Jooble API", response, env.JOOBLE_API_KEY);
    const body = joobleSchema.parse(await response.json());
    for (const job of body.jobs) {
      jobs.push({
        externalId: job.id,
        title: job.title,
        company: job.company || "Perusahaan tidak disebutkan",
        location: job.location ?? query.location,
        description: job.snippet ?? "",
        salaryText: job.salary ?? "",
        url: job.link,
        postedAt: job.updated ? new Date(job.updated) : null,
        isSnippet: true,
      });
    }
  }
  return jobs;
}

// --- JobStreet via Apify -------------------------------------------------------

const jobstreetSchema = z.array(
  z.object({
    jobId: z.union([z.string(), z.number()]).transform(String),
    title: z.string(),
    company: z.object({ name: z.string().nullish() }).nullish(),
    location: z.string().nullish(),
    salary: z.string().nullish(),
    workArrangement: z.string().nullish(),
    description: z.string().nullish(),
    jobDescriptionHtml: z.string().nullish(),
    postDate: z.string().nullish(),
    expiryDate: z.string().nullish(),
    jobUrl: z.string().nullish(),
    url: z.string().nullish(),
  }),
);

function jobstreetSearchUrls() {
  const raw = env.JOBSTREET_SEARCH_URLS;
  if (!raw) throw new Error("JOBSTREET_SEARCH_URLS belum diisi");
  const urls = raw
    .split(/[,\r\n]/)
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      const url = new URL(value);
      if (url.protocol !== "https:" || url.hostname !== "id.jobstreet.com" || !/^\/id\/jobs(?:\/|$)/.test(url.pathname)) {
        throw new Error("URL pencarian JobStreet harus memakai https://id.jobstreet.com/id/jobs");
      }
      return url.toString();
    });
  if (!urls.length) throw new Error("JOBSTREET_SEARCH_URLS belum diisi");
  if (urls.length > 5) throw new Error("Maksimal 5 URL pencarian JobStreet per sinkronisasi");
  return urls;
}

async function fetchJobstreet(): Promise<RawJob[]> {
  if (!env.APIFY_API_TOKEN) throw new Error("APIFY_API_TOKEN belum diisi");
  const endpoint = new URL("https://api.apify.com/v2/actors/easyapi~jobstreet-job-scraper/run-sync-get-dataset-items");
  endpoint.searchParams.set("timeout", "45");
  endpoint.searchParams.set("maxItems", "100");
  endpoint.searchParams.set("maxTotalChargeUsd", "1");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.APIFY_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ jobSearchUrls: jobstreetSearchUrls(), maxItems: 100, scrapeJobDescription: false }),
    redirect: "error",
    signal: AbortSignal.timeout(50_000),
  });
  if (!response.ok) await throwProviderError("Apify JobStreet", response, env.APIFY_API_TOKEN);
  const jobs = jobstreetSchema.parse(await response.json());
  return jobs.map((job) => {
    const directUrl = [job.jobUrl, job.url].find((candidate) => {
      if (!candidate || !URL.canParse(candidate)) return false;
      const url = new URL(candidate);
      return url.protocol === "https:" && url.hostname === "id.jobstreet.com";
    });
    const arrangement = job.workArrangement ?? "";
    return {
      externalId: job.jobId,
      title: job.title,
      company: job.company?.name || "Perusahaan tidak disebutkan",
      location: job.location ?? "",
      workMode: /\bhybrid\b/i.test(arrangement)
        ? "hybrid"
        : /\bremote\b|\bwork from home\b/i.test(arrangement)
          ? "remote"
          : /\bon[- ]?site\b|\boffice\b/i.test(arrangement)
            ? "onsite"
            : null,
      description: job.description ?? job.jobDescriptionHtml ?? "",
      salaryText: job.salary ?? "",
      url: directUrl ?? `https://id.jobstreet.com/id/job/${encodeURIComponent(job.jobId)}`,
      postedAt: job.postDate ? new Date(job.postDate) : null,
      expiresAt: job.expiryDate ? new Date(job.expiryDate) : null,
      applyOnSite: true,
    };
  });
}

// --- Careerjet -----------------------------------------------------------------

const careerjetSchema = z.object({
  type: z.string(),
  message: z.string().nullish(),
  jobs: z
    .array(
      z.object({
        title: z.string(),
        company: z.string().nullish(),
        date: z.string().nullish(),
        description: z.string().nullish(),
        locations: z.string().nullish(),
        salary: z.string().nullish(),
        url: z.string(),
      }),
    )
    .default([]),
});

async function fetchCareerjet({ queries, trigger }: FetchContext): Promise<RawJob[]> {
  if (!env.CAREERJET_API_KEY) throw new Error("CAREERJET_API_KEY belum diisi");
  if (!trigger) throw new Error("Careerjet hanya dipanggil saat pengguna menekan Perbarui lowongan");
  const jobs: RawJob[] = [];
  for (const query of queries) {
    const params = new URLSearchParams({
      locale_code: "id_ID",
      keywords: query.keywords,
      location: query.location,
      sort: "date",
      page_size: "50",
      fragment_size: "500",
      user_ip: trigger.ip,
      user_agent: trigger.userAgent,
    });
    const body = await getJson(careerjetSchema, `https://search.api.careerjet.net/v4/query?${params}`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${env.CAREERJET_API_KEY}:`).toString("base64")}`,
        Referer: env.APP_URL,
      },
    });
    for (const job of body.jobs) {
      jobs.push({
        externalId: job.url,
        title: job.title,
        company: job.company || "Perusahaan tidak disebutkan",
        location: job.locations ?? query.location,
        description: job.description ?? "",
        salaryText: job.salary ?? "",
        url: job.url,
        postedAt: job.date ? new Date(job.date) : null,
        isSnippet: true,
      });
    }
  }
  return jobs;
}

// --- Feed perusahaan ---------------------------------------------------------------

const dateString = z.string().nullish().transform((v) => (v ? new Date(v) : null));

/** Format feed JSON milik perusahaan mitra, dijelaskan di README. */
export const feedJobSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  title: z.string().min(3),
  company: z.string().min(2),
  location: z.string().default(""),
  description: z.string().default(""),
  url: z.string().url().nullish(),
  apply_email: z.string().email().nullish(),
  salary_min: z.number().int().positive().nullish(),
  salary_max: z.number().int().positive().nullish(),
  work_mode: z.enum(["remote", "hybrid", "onsite"]).nullish(),
  job_type: z.enum(["penuh_waktu", "kontrak", "magang", "lepas"]).nullish(),
  min_experience: z.number().min(0).max(40).nullish(),
  min_education: z.enum(["sma", "d3", "s1", "s2", "s3"]).nullish(),
  posted_at: dateString,
  expires_at: dateString,
});

const greenhouseSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.number().transform(String),
      title: z.string(),
      absolute_url: z.string(),
      updated_at: z.string().nullish(),
      content: z.string().nullish(),
      location: z.object({ name: z.string().nullish() }).nullish(),
    }),
  ),
});

const leverSchema = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    hostedUrl: z.string(),
    createdAt: z.number().nullish(),
    descriptionPlain: z.string().nullish(),
    workplaceType: z.string().nullish(),
    categories: z.object({ location: z.string().nullish(), commitment: z.string().nullish() }).nullish(),
  }),
);

async function fetchFeed(source: Source): Promise<RawJob[]> {
  const { format = "json", url = "", board = "", company = source.name } = source.config;
  if (format === "greenhouse") {
    const body = await getJson(greenhouseSchema, `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true`);
    return body.jobs.map((job) => ({
      externalId: job.id,
      title: job.title,
      company,
      location: job.location?.name ?? "",
      description: (job.content ?? "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&"),
      url: job.absolute_url,
      postedAt: job.updated_at ? new Date(job.updated_at) : null,
    }));
  }
  if (format === "lever") {
    const body = await getJson(leverSchema, `https://api.lever.co/v0/postings/${encodeURIComponent(board)}?mode=json`);
    return body.map((job) => ({
      externalId: job.id,
      title: job.text,
      company,
      location: job.categories?.location ?? "",
      description: job.descriptionPlain ?? "",
      url: job.hostedUrl,
      workMode: job.workplaceType === "remote" || job.workplaceType === "hybrid" || job.workplaceType === "onsite" ? job.workplaceType : null,
      postedAt: job.createdAt ? new Date(job.createdAt) : null,
    }));
  }
  const target = new URL(url);
  if (target.protocol !== "https:") throw new Error("Feed harus memakai https");
  const rows = await getJson(z.array(feedJobSchema).max(5000), target.toString());
  return rows.map((job) => ({
    externalId: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    description: job.description,
    url: job.url,
    applyEmail: job.apply_email,
    salaryMin: job.salary_min,
    salaryMax: job.salary_max,
    workMode: job.work_mode,
    jobType: job.job_type,
    minExperience: job.min_experience,
    minEducation: job.min_education,
    postedAt: job.posted_at,
    expiresAt: job.expires_at,
  }));
}

/** Sumber yang bisa ditarik. Glints dan Dealls masih menunggu kemitraan. */
export async function fetchFromSource(source: Source, context: FetchContext): Promise<RawJob[]> {
  switch (source.type) {
    case "himalayas":
      return fetchHimalayas(context.queries.map((q) => q.keywords), context.trigger === null);
    case "jobicy":
      return fetchJobicy();
    case "jooble":
      return fetchJooble(context);
    case "jobstreet":
      return fetchJobstreet();
    case "careerjet":
      return fetchCareerjet(context);
    case "feed":
      return fetchFeed(source);
    default:
      return [];
  }
}

/** Sumber yang ditarik berkala. Careerjet hanya dipicu pengguna. */
export const SCHEDULED_TYPES = ["himalayas", "jobicy", "jooble", "jobstreet", "feed"] as const satisfies Source["type"][];
export const isScheduled = (type: Source["type"]) => (SCHEDULED_TYPES as readonly string[]).includes(type);
