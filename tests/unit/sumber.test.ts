import { afterEach, describe, expect, it, vi } from "vitest";
import { formatSalary, jobSalary } from "@/lib/format";
import { normalizeJob } from "@/lib/jobs/normalize";
import { describePay, fetchHimalayas, fetchJobicy } from "@/lib/jobs/remote";

const NOW = new Date("2026-12-16T03:00:00Z");
const seconds = (iso: string) => Date.parse(iso) / 1000;

/** Mengganti fetch dengan jawaban tiruan dan mencatat alamat yang dipanggil. */
function fakeApi(answer: (url: URL) => unknown) {
  const calls: URL[] = [];
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const body = answer(url);
    return body === null ? new Response("", { status: 429 }) : Response.json(body);
  });
  return calls;
}
afterEach(() => vi.unstubAllGlobals());

describe("gaji dari sumber asing", () => {
  it.each([
    [{ currency: "IDR", period: "annual", min: 120_000_000, max: 180_000_000 }, { salaryMin: 10_000_000, salaryMax: 15_000_000 }],
    [{ currency: "USD", period: "hourly", min: 20, max: 35 }, { salaryNote: "USD 20–35 per jam" }],
    [{ currency: "USD", period: "yearly", min: 48_000, max: null }, { salaryNote: "USD 48.000 per tahun" }],
    [{ currency: "USD", period: "annual", min: 0, max: 0 }, {}],
    [{ currency: "USD", period: "entah", min: 1, max: 2 }, {}],
    [{ currency: null, period: "annual", min: 1, max: 2 }, {}],
  ])("%o", (pay, expected) => expect(describePay(pay)).toEqual(expected));

  it("tampil apa adanya, tidak sebagai gaji kosong", () => {
    expect(jobSalary({ salaryMin: null, salaryMax: null, salaryNote: "USD 20–35 per jam" })).toBe("USD 20–35 per jam");
    expect(jobSalary({ salaryMin: 5_000_000, salaryMax: null, salaryNote: null })).toBe(formatSalary(5_000_000, null));
  });
});

describe("Himalayas", () => {
  const job = (guid: string, patch = {}) => ({
    guid,
    title: "Accountant",
    companyName: "Contoh Remote",
    employmentType: "Contractor",
    locationRestrictions: ["Indonesia", "Malaysia"],
    description: "<p>Send your CV to hr@contoh.example</p>",
    pubDate: seconds("2026-12-10T00:00:00Z"),
    expiryDate: seconds("2027-01-10T00:00:00Z"),
    applicationLink: `https://himalayas.app/companies/contoh/jobs/${guid}`,
    ...patch,
  });

  it("mencari posisi dengan istilah Inggris dan hanya menyimpan yang terbuka untuk Indonesia", async () => {
    const calls = fakeApi(() => ({ jobs: [job("a"), job("b", { locationRestrictions: [] }), job("c", { locationRestrictions: ["Japan"] })] }));
    const jobs = await fetchHimalayas(["Accounting Staff", "Accounting Staff"], false);
    expect(calls.map((u) => u.searchParams.get("q"))).toEqual(["accountant"]);
    expect(jobs.map((j) => [j.externalId, j.location, j.jobType])).toEqual([
      ["a", "Indonesia dan 1 negara lain", "kontrak"],
      ["b", "Seluruh dunia", "kontrak"],
    ]);
  });

  it("selalu dilamar lewat tautan asli walau deskripsinya memuat email", async () => {
    fakeApi(() => ({ jobs: [job("a")] }));
    const [raw] = await fetchHimalayas(["Accounting Staff"], false);
    expect(normalizeJob(raw, NOW)).toMatchObject({
      applyMethod: "situs",
      applyTarget: "https://himalayas.app/companies/contoh/jobs/a",
      workMode: "remote",
      expiresAt: new Date("2027-01-10T00:00:00Z"),
    });
  });

  it("menyimpan yang sudah didapat bila kuota habis di tengah, dan gagal bila tidak dapat apa pun", async () => {
    fakeApi((url) => (url.searchParams.get("q") ? { jobs: [job("a")] } : null));
    expect(await fetchHimalayas(["Auditor"], true)).toHaveLength(1);
    fakeApi(() => null);
    await expect(fetchHimalayas(["Auditor"], true)).rejects.toThrow("himalayas.app menjawab 429");
  });
});

describe("Jobicy", () => {
  const job = (id: number, jobGeo: string) => ({
    id,
    url: `https://jobicy.com/jobs/${id}`,
    jobTitle: "QA Engineer",
    companyName: "Contoh Remote",
    jobType: ["Full-Time"],
    jobGeo,
    jobDescription: "<p>Test things</p>",
    pubDate: "2026-12-10T00:00:00+00:00",
    expiryDate: "2027-01-10T00:00:00+00:00",
  });

  it("mengikuti semua halaman dan membuang wilayah tanpa Indonesia", async () => {
    const calls = fakeApi((url) => {
      if (url.searchParams.get("geo") === "apac") return { jobs: [job(3, "APAC"), job(4, "Philippines"), job(1, "Anywhere")] };
      return url.searchParams.get("cursor") ? { jobs: [job(2, "Anywhere")] } : { jobs: [job(1, "Anywhere")], nextCursor: "lanjut" };
    });
    const jobs = await fetchJobicy();
    expect(calls).toHaveLength(3);
    expect(jobs.map((j) => [j.externalId, j.location])).toEqual([["1", "Seluruh dunia"], ["2", "Seluruh dunia"], ["3", "Asia Pasifik"]]);
    expect(jobs[0]).toMatchObject({ jobType: "penuh_waktu", applyOnSite: true, url: "https://jobicy.com/jobs/1" });
  });

  it("menggagalkan seluruh penarikan bila satu halaman gagal, supaya lowongan tidak salah ditutup", async () => {
    fakeApi((url) => (url.searchParams.get("geo") === "apac" ? null : { jobs: [job(1, "Anywhere")] }));
    await expect(fetchJobicy()).rejects.toThrow("jobicy.com menjawab 429");
  });
});
