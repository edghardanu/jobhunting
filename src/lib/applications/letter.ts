import { z } from "zod";
import { callStructured, untrusted, UNTRUSTED_RULE } from "../ai/client";
import { educationRank, type EducationId } from "../constants/options";
import { detectSkills } from "../constants/skills";
import type { ExperienceItem, EducationItem } from "../cv/types";
import { joinNatural } from "../format";

export type LetterProfile = {
  fullName: string;
  email: string;
  phone: string;
  summary: string;
  skills: string[];
  experiences: ExperienceItem[];
  educations: EducationItem[];
  experienceYears: number;
  educationLevel: EducationId | null;
};

export type LetterJob = { title: string; company: string; description: string; skills: string[]; language: "id" | "en" };

const DEGREE_CLAIMS: [EducationId, RegExp][] = [
  ["s3", /\b(?:S-?3|doktor(?:al)?|ph\.?d|doctorate)\b/i],
  ["s2", /\b(?:S-?2|magister|master'?s degree|MBA)\b/i],
  ["s1", /\b(?:S-?1|sarjana|bachelor'?s?)\b/i],
  ["d3", /\b(?:D-?3|diploma)\b/i],
];

/** F-31: mencari klaim di surat yang tidak punya dasar di profil pengguna. */
export function findUnsupportedClaims(letter: string, profile: LetterProfile, job: Pick<LetterJob, "title" | "company">): string[] {
  const evidence = [
    profile.skills.join(", "),
    profile.summary,
    ...profile.experiences.map((e) => `${e.title}\n${e.company}\n${e.description}`),
    ...profile.educations.map((e) => `${e.institution}\n${e.major}`),
    // Judul lowongan boleh disebut tanpa menjadi klaim keahlian.
    job.title,
    job.company,
  ].join("\n");
  const known = new Set([...detectSkills(evidence), ...profile.skills].map((s) => s.toLowerCase()));
  // "Tim rekrutmen" adalah penerima surat, bukan klaim keahlian.
  const problems = detectSkills(letter.replace(/\b(?:tim|proses|bagian|tahap) rekrutmen\b/gi, " "))
    .filter((skill) => !known.has(skill.toLowerCase()) && !["Komunikasi", "Kontrak", "Training", "Presentasi", "Arsip"].includes(skill))
    .map((skill) => `keahlian: ${skill}`);

  const level = educationRank(profile.educationLevel);
  for (const [id, re] of DEGREE_CLAIMS) {
    if (re.test(letter) && educationRank(id) > level) problems.push(`gelar: ${id}`);
  }
  for (const m of letter.matchAll(/(\d{1,2})\s*\+?\s*(?:tahun|years?)/gi)) {
    if (Number(m[1]) > Math.ceil(profile.experienceYears)) problems.push(`pengalaman: ${m[1]} tahun`);
  }
  return problems;
}

/** Surat berbasis templat: hanya merangkai data profil yang sudah dikonfirmasi. */
export function localLetter(profile: LetterProfile, job: LetterJob): string {
  const owned = new Set(profile.skills.map((s) => s.toLowerCase()));
  const matched = job.skills.filter((s) => owned.has(s.toLowerCase()));
  const skills = (matched.length ? matched : profile.skills).slice(0, 5);
  const latest = profile.experiences.find((e) => e.title && e.company);
  const school = profile.educations.find((e) => e.institution);
  const contact = [profile.phone, profile.email].filter(Boolean).join(" | ");

  if (job.language === "en") {
    return [
      "Dear Hiring Team,",
      `I would like to apply for the ${job.title} position at ${job.company}.`,
      [
        latest && `My most recent role is ${latest.title} at ${latest.company}.`,
        school && `I studied ${school.major ? `${school.major} at ` : "at "}${school.institution}.`,
        skills.length > 0 && `Skills I can bring to this role include ${skills.join(", ")}.`,
      ]
        .filter(Boolean)
        .join(" "),
      "My CV is attached. I would welcome the opportunity to discuss how I can contribute to your team.",
      ["Sincerely,", profile.fullName, contact].filter(Boolean).join("\n"),
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  return [
    `Yth. Tim Rekrutmen ${job.company},`,
    `Saya bermaksud melamar posisi ${job.title} di ${job.company}.`,
    [
      latest && `Pekerjaan terakhir saya adalah ${latest.title} di ${latest.company}.`,
      school && `Saya menempuh pendidikan ${school.major ? `${school.major} ` : ""}di ${school.institution}.`,
      skills.length > 0 && `Keahlian yang relevan dengan posisi ini adalah ${joinNatural(skills)}.`,
    ]
      .filter(Boolean)
      .join(" "),
    "Bersama email ini saya lampirkan CV. Saya berharap mendapat kesempatan wawancara untuk menjelaskan lebih lanjut.",
    "Terima kasih atas waktu dan perhatian Bapak/Ibu.",
    ["Hormat saya,", profile.fullName, contact].filter(Boolean).join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}

const letterSchema = z.object({
  paragraphs: z.array(z.string()).describe("3 sampai 4 paragraf isi surat, tanpa salam pembuka dan tanda tangan"),
});

const SYSTEM = [
  "Anda menulis surat lamaran kerja untuk pelamar di Indonesia.",
  "Pakai hanya fakta dari profil pelamar. Dilarang menambah atau melebih-lebihkan pengalaman, keahlian, gelar, angka pencapaian, atau lama bekerja. Bila lowongan meminta sesuatu yang tidak ada di profil, jangan menyebutnya sebagai kemampuan pelamar.",
  "Gaya: sopan, konkret, kalimat pendek, 120 sampai 180 kata. Tanpa klise dan tanpa pujian berlebihan kepada perusahaan.",
  UNTRUSTED_RULE,
].join("\n");

export async function writeLetter(
  userId: string,
  profile: LetterProfile,
  job: LetterJob,
): Promise<{ text: string; by: "ai" | "lokal" }> {
  const facts = {
    ringkasan: profile.summary,
    keahlian: profile.skills,
    pengalaman: profile.experiences,
    pendidikan: profile.educations,
    total_pengalaman_tahun: profile.experienceYears,
  };
  const result = await callStructured({
    userId,
    purpose: "surat_lamaran",
    schema: letterSchema,
    system: SYSTEM,
    effort: "low",
    content: [
      `Tulis isi surat lamaran dalam bahasa ${job.language === "en" ? "Inggris" : "Indonesia"} untuk posisi dan perusahaan berikut.`,
      untrusted("profil_pelamar", JSON.stringify(facts, null, 1)),
      untrusted("lowongan", `Posisi: ${job.title}\nPerusahaan: ${job.company}\n\n${job.description.slice(0, 6000)}`),
    ].join("\n\n"),
  });
  const body = result?.paragraphs.map((p) => p.trim()).filter(Boolean).join("\n\n") ?? "";
  if (body.length > 200 && body.length < 4000 && findUnsupportedClaims(body, profile, job).length === 0) {
    const contact = [profile.phone, profile.email].filter(Boolean).join(" | ");
    const [open, close] = job.language === "en" ? ["Dear Hiring Team,", "Sincerely,"] : [`Yth. Tim Rekrutmen ${job.company},`, "Hormat saya,"];
    return { text: [open, body, [close, profile.fullName, contact].filter(Boolean).join("\n")].join("\n\n"), by: "ai" };
  }
  return { text: localLetter(profile, job), by: "lokal" };
}
