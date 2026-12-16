import { z } from "zod";
import { callStructured, untrusted, UNTRUSTED_RULE } from "../ai/client";
import { detectCities } from "../constants/cities";
import { uniqueSkills } from "../constants/skills";
import { EMAIL_RE, parseCvLocally, PHONE_RE } from "./parse-local";
import type { CvExtraction } from "./types";

const aiSchema = z.object({
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  city: z.string().describe("Kota domisili, kosong bila tidak disebutkan"),
  summary: z.string().describe("Ringkasan profil yang tertulis di CV, maksimal 3 kalimat"),
  skills: z.array(z.string()).describe("Keahlian yang tertulis di CV, nama singkat"),
  experiences: z.array(
    z.object({
      title: z.string(),
      company: z.string(),
      start: z.string().describe("YYYY-MM, kosong bila tidak disebutkan"),
      end: z.string().describe("YYYY-MM atau 'sekarang', kosong bila tidak disebutkan"),
      description: z.string(),
    }),
  ),
  educations: z.array(
    z.object({
      institution: z.string(),
      major: z.string(),
      level: z.enum(["sma", "d3", "s1", "s2", "s3"]).nullable().describe("sma untuk SMA/SMK, s1 juga untuk D4"),
      year: z.string().describe("Tahun lulus, kosong bila tidak disebutkan"),
    }),
  ),
});

const SYSTEM = [
  "Anda mengekstrak data CV pelamar kerja Indonesia menjadi JSON.",
  "Salin hanya yang benar-benar tertulis. Jangan menebak, melengkapi, atau menambah pengalaman, keahlian, maupun gelar. Biarkan kosong bila tidak ada.",
  "Penanda [EMAIL] dan [TELEPON] adalah data yang sudah disamarkan: isi kolom email dan phone dengan string kosong untuk penanda itu.",
  UNTRUSTED_RULE,
].join("\n");

const clip = (value: string, max: number) => value.trim().slice(0, max);

function normalize(raw: z.infer<typeof aiSchema>): CvExtraction {
  const period = (value: string) => (/^(?:\d{4}(?:-\d{2})?|sekarang)$/i.test(value.trim()) ? value.trim().toLowerCase() : "");
  return {
    fullName: clip(raw.fullName, 120),
    email: raw.email.match(EMAIL_RE)?.[0] ?? "",
    phone: clip(raw.phone, 30).replace(/[^\d+]/g, ""),
    city: detectCities(raw.city)[0] ?? clip(raw.city, 60),
    summary: clip(raw.summary, 800),
    skills: uniqueSkills(raw.skills.map((s) => clip(s, 60))).slice(0, 40),
    experiences: raw.experiences.slice(0, 12).map((e) => ({
      title: clip(e.title, 160),
      company: clip(e.company, 160),
      start: period(e.start),
      end: period(e.end),
      description: clip(e.description, 2000),
    })),
    educations: raw.educations.slice(0, 6).map((e) => ({
      institution: clip(e.institution, 200),
      major: clip(e.major, 200),
      level: e.level,
      year: clip(e.year, 20),
    })),
  };
}

export type CvParseResult =
  | { ok: true; by: "ai" | "ai_ocr" | "lokal"; data: CvExtraction }
  | { ok: false; reason: "tanpa_teks" };

/** Teks di bawah jumlah ini berarti CV adalah hasil pindai (F-14). */
const MIN_TEXT = 80;

export async function parseCv(userId: string, text: string, pdf: Buffer): Promise<CvParseResult> {
  if (text.replace(/\s/g, "").length < MIN_TEXT) {
    const scanned = await callStructured({
      userId,
      purpose: "baca_cv",
      schema: aiSchema,
      system: SYSTEM,
      effort: "medium",
      content: [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") } },
        { type: "text", text: "Baca CV hasil pindai di atas dan ekstrak datanya." },
      ],
    });
    return scanned ? { ok: true, by: "ai_ocr", data: normalize(scanned) } : { ok: false, reason: "tanpa_teks" };
  }

  const local = parseCvLocally(text);
  // Kontak dibaca di server sendiri, jadi tidak perlu dikirim ke penyedia AI.
  const masked = text
    .replace(new RegExp(EMAIL_RE.source, "gi"), "[EMAIL]")
    .replace(new RegExp(PHONE_RE.source, "g"), "[TELEPON]");
  const extracted = await callStructured({
    userId,
    purpose: "baca_cv",
    schema: aiSchema,
    system: SYSTEM,
    effort: "low",
    content: `Ekstrak data dari CV berikut.\n\n${untrusted("cv", masked)}`,
  });
  if (!extracted) return { ok: true, by: "lokal", data: local };
  return { ok: true, by: "ai", data: { ...normalize(extracted), email: local.email, phone: local.phone } };
}
