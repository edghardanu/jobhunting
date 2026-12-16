import { describe, expect, it } from "vitest";
import { detectJobSkills } from "@/lib/constants/skills";
import { assessJob } from "@/lib/jobs/fraud";
import { dedupeHash, detectApplyEmail, detectMinEducation, detectMinExperience, normalizeJob, parseSalary, stripHtml } from "@/lib/jobs/normalize";

const NOW = new Date("2026-12-16T03:00:00Z");

describe("normalisasi lowongan", () => {
  it.each([
    ["Rp 8.000.000 - Rp 11.000.000", 8_000_000, 11_000_000],
    ["8-11 juta", 8_000_000, 11_000_000],
    ["IDR 8,000,000", 8_000_000, 8_000_000],
    ["Mulai Rp 5 jt", 5_000_000, null],
    ["Hingga 10 juta", null, 10_000_000],
    ["Rp 120.000.000 per tahun", 10_000_000, 10_000_000],
    ["USD 2000", null, null],
    ["Kompetitif", null, null],
  ])("membaca gaji %s", (text, min, max) => expect(parseSalary(text)).toEqual({ min, max }));

  it("membaca syarat pengalaman dan pendidikan", () => {
    expect(detectMinExperience("Pengalaman minimal 3 tahun")).toBe(3);
    expect(detectMinExperience("2-4 years of experience")).toBe(2);
    expect(detectMinExperience("Fresh graduate dipersilakan")).toBe(0);
    expect(detectMinExperience("Perusahaan berdiri 20 tahun lalu")).toBeNull();
    expect(detectMinEducation("Pendidikan minimal D3 atau S1")).toBe("d3");
  });

  it("email hanya dianggap alamat lamaran bila ada ajakan mengirim", () => {
    expect(detectApplyEmail("Kirim CV ke HR@contoh.example.")).toBe("hr@contoh.example");
    expect(detectApplyEmail("Jangan balas ke noreply@contoh.example")).toBeNull();
  });

  it("membuang HTML", () => expect(stripHtml("<p>Halo <b>Anda</b></p><ul><li>Satu</li></ul>")).toBe("Halo Anda\n• Satu"));

  it("lowongan yang sama dari dua sumber punya sidik jari yang sama", () => {
    expect(dedupeHash("Frontend Developer (Remote)", "PT Contoh Digital Tbk", "Jakarta")).toBe(dedupeHash("frontend developer", "Contoh Digital", "Jakarta"));
  });

  it("menentukan cara lamar dan menolak lowongan tanpa jalur lamaran", () => {
    const raw = { externalId: "1", title: "Admin", company: "PT Contoh", description: "" };
    expect(normalizeJob({ ...raw, applyEmail: "hr@contoh.example" }, NOW)?.applyMethod).toBe("email");
    expect(normalizeJob({ ...raw, url: "https://contoh.example/1" }, NOW)?.applyMethod).toBe("situs");
    expect(normalizeJob({ ...raw, url: "javascript:alert(1)" }, NOW)).toBeNull();
    expect(normalizeJob(raw, NOW)).toBeNull();
  });
});

describe("keahlian yang diminta", () => {
  it("tidak terkecoh alamat email, tim rekrutmen, atau bidang usaha", () => {
    const text = "Kami membangun aplikasi logistik.\n• Menguasai React dan CSS\nKirim CV ke rekrutmen@contoh.example. Tidak ada biaya selama rekrutmen.";
    expect(detectJobSkills("Frontend Developer", text)).toEqual(["React", "CSS"]);
  });
  it("tetap mengenalinya bila memang syarat", () => {
    expect(detectJobSkills("HR Generalist", "Menangani rekrutmen dan payroll.")).toEqual(expect.arrayContaining(["Rekrutmen", "Payroll"]));
  });
  it.each([
    "Provide accurate reports and manage A/P, A/R, and R&D budgets",
    "• Accurate and timely work",
    "Own the go-to-market plan. Go above and beyond",
    "You manage your time, react quickly, rest well, and express ideas",
  ])("tidak terkecoh kata Inggris biasa: %s", (text) => expect(detectJobSkills("Staff", text)).toEqual([]));
  it.each([
    ["Menguasai software Accurate dan MYOB", ["Accurate", "MYOB"]],
    ["• Accurate", ["Accurate"]],
    ["Go developer dengan pengalaman REST API", ["Go", "REST API"]],
    ["Statistics in R, APIs in Go", ["Go", "R", "Statistika"]],
    ["React, Express, Spring", ["React", "Express.js", "Spring Boot"]],
  ])("tetap mengenali nama yang dimaksud: %s", (text, names) => expect(detectJobSkills("Staff", text).sort()).toEqual([...names].sort()));
});

describe("F-37, lowongan mencurigakan", () => {
  const base = { title: "Admin", company: "PT Contoh", description: "", applyEmail: "hr@contoh.example", salaryMax: 6_000_000, minExperience: 1 };
  it.each([
    ["biaya pendaftaran", { description: "Peserta wajib transfer biaya pendaftaran ke rekening panitia." }],
    ["data perbankan", { description: "Siapkan foto ATM dan kode OTP." }],
    ["penghasilan mudah", { description: "Cukup like dan follow, komisi harian." }],
    ["email sementara", { applyEmail: "hr@mailinator.com" }],
    ["konten dewasa di judul", { title: "Chat Specialist (18+)" }],
    ["konten dewasa di deskripsi", { description: "Mengelola akun OnlyFans milik kreator." }],
  ])("memblokir: %s", (_name, patch) => expect(assessJob({ ...base, ...patch }).blocked).toBe(true));

  it("tidak memblokir peringatan antipenipuan yang wajar", () => {
    expect(assessJob({ ...base, description: "Kami tidak memungut biaya pendaftaran apa pun. Waspada penipuan." })).toEqual({ blocked: false, reasons: [] });
  });
  it("satu tanda lemah hanya menjadi peringatan", () => {
    const result = assessJob({ ...base, applyEmail: "ptcontoh@gmail.com" });
    expect(result.blocked).toBe(false);
    expect(result.reasons).toHaveLength(1);
  });
});
