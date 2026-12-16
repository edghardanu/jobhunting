import { describe, expect, it } from "vitest";
import { adjustWeights, isBlacklisted, mandatoryFilter, normalizeWeights, scoreJob, type Candidate, type JobForMatch } from "@/lib/matching/score";
import { COMPONENTS, DEFAULT_WEIGHTS } from "@/lib/matching/types";

const NOW = new Date("2026-12-16T03:00:00Z");

const candidate: Candidate = {
  userId: "u1",
  jobTitles: ["Frontend Developer"],
  salaryMin: 7_000_000,
  salaryMax: 12_000_000,
  locations: ["Jakarta"],
  workModes: ["hybrid", "onsite"],
  jobTypes: [],
  minExperience: "1-3",
  minEducation: "s1",
  companyBlacklist: [],
  skills: ["React", "TypeScript"],
  experienceTitles: ["Frontend Developer"],
  cvExperienceYears: 2,
  embedding: null,
  weights: null,
};

const job: JobForMatch = {
  id: "j1",
  title: "Frontend Developer",
  company: "PT Contoh Digital",
  cities: ["Jakarta Selatan"],
  workMode: "hybrid",
  jobType: "penuh_waktu",
  salaryMin: 8_000_000,
  salaryMax: 11_000_000,
  salaryNote: null,
  minExperience: 2,
  minEducation: "s1",
  skills: ["React", "TypeScript", "GraphQL"],
  expiresAt: new Date("2027-01-10"),
  closedAt: null,
  moderation: "aktif",
  ownerUserId: null,
  embedding: null,
};

const filter = (c: Partial<Candidate>, j: Partial<JobForMatch>) => mandatoryFilter({ ...candidate, ...c }, { ...job, ...j }, NOW);

describe("tahap 1, filter wajib", () => {
  it("meloloskan lowongan yang sesuai", () => expect(filter({}, {})).toBeNull());

  it.each([
    ["kedaluwarsa", {}, { expiresAt: NOW }, "tidak_aktif"],
    ["sudah ditutup", {}, { closedAt: NOW }, "tidak_aktif"],
    ["diblokir karena mencurigakan", {}, { moderation: "diblokir" as const }, "diblokir"],
    ["kota berbeda", {}, { cities: ["Surabaya"] }, "lokasi"],
    ["mode kerja tidak dipilih", {}, { workMode: "remote" as const }, "lokasi"],
    ["pendidikan lebih tinggi", {}, { minEducation: "s2" as const }, "pendidikan"],
    ["pengalaman lebih tinggi", {}, { minExperience: 5 }, "pengalaman"],
    ["daftar hitam", { companyBlacklist: ["contoh digital"] }, {}, "daftar_hitam"],
    ["tautan milik pengguna lain", {}, { ownerUserId: "u2" }, "milik_pengguna_lain"],
    ["jenis kerja tidak dipilih", { jobTypes: ["magang" as const] }, {}, "jenis_kerja"],
  ])("menolak: %s", (_name, c, j, reason) => expect(filter(c, j)).toBe(reason));

  it("remote mengabaikan kota bila pengguna menerima remote", () => {
    expect(filter({ workModes: ["remote"], locations: [] }, { workMode: "remote", cities: ["Medan"] })).toBeNull();
  });

  it("daftar hitam mengabaikan PT, Tbk, dan huruf besar, tetapi tidak mencocokkan sebagian kata", () => {
    expect(isBlacklisted("PT. Contoh Digital Tbk", ["contoh digital"])).toBe(true);
    expect(isBlacklisted("PT Maju Bersama", ["Maju"])).toBe(true);
    expect(isBlacklisted("PT Majukarya", ["Maju"])).toBe(false);
  });
});

describe("tahap 2, skor", () => {
  it("memakai bobot PRD dan selalu 0 sampai 100", () => {
    expect(DEFAULT_WEIGHTS).toEqual({ keahlian: 35, posisi: 25, pengalaman: 20, gaji: 10, lokasi: 10 });
    const { score, reasons } = scoreJob(candidate, job);
    expect(score).toBe(reasons.components.reduce((sum, c) => sum + c.points, 0));
    expect(score).toBeGreaterThanOrEqual(80);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("menjelaskan keahlian yang cocok dan yang kurang", () => {
    const { reasons } = scoreJob(candidate, job);
    expect(reasons.matchedSkills).toEqual(["React", "TypeScript"]);
    expect(reasons.missingSkills).toEqual(["GraphQL"]);
  });

  it("gaji kosong bernilai netral, gaji di bawah minimum menurunkan skor", () => {
    const salary = (patch: Partial<JobForMatch>) => scoreJob(candidate, { ...job, ...patch }).reasons.components.find((c) => c.id === "gaji")!;
    expect(salary({ salaryMin: null, salaryMax: null })).toMatchObject({ points: 5, note: "Gaji tidak disebutkan" });
    expect(salary({})).toMatchObject({ points: 10 });
    expect(salary({ salaryMin: 2_500_000, salaryMax: 3_500_000 })).toMatchObject({ points: 0, note: "Di bawah gaji minimum Anda" });
  });

  it("umpan balik menaikkan bobot komponen yang dikeluhkan, jumlahnya tetap 100", () => {
    let weights = adjustWeights(null, "gaji");
    for (let i = 0; i < 20; i++) weights = adjustWeights(weights, "gaji");
    expect(weights.gaji).toBeGreaterThan(DEFAULT_WEIGHTS.gaji);
    expect(weights.gaji).toBeLessThanOrEqual(DEFAULT_WEIGHTS.gaji * 2);
    const shown = normalizeWeights(weights);
    expect(COMPONENTS.reduce((sum, id) => sum + shown[id], 0)).toBe(100);
  });
});
