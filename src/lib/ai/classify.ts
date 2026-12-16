import { z } from "zod";
import { callStructured, untrusted, UNTRUSTED_RULE } from "./client";

export const REPLY_LABELS = ["diproses", "undangan", "ditolak", "diterima", "lainnya"] as const;
export type ReplyLabel = (typeof REPLY_LABELS)[number];

export type ReplyClassification = {
  label: ReplyLabel;
  confidence: number;
  summary: string;
  schedule: string | null;
  nextStep: string | null;
  reason: string | null;
};

const replySchema = z.object({
  label: z.enum(REPLY_LABELS),
  confidence: z.number().describe("0 sampai 1, seberapa yakin label ini benar"),
  summary: z.string().describe("Satu kalimat bahasa Indonesia, maksimal 100 karakter"),
  schedule: z
    .string()
    .nullable()
    .describe("Jadwal wawancara atau tes persis seperti di email, misalnya '18 Des 2026, 10.00 WIB'"),
  nextStep: z.string().nullable().describe("Yang perlu dilakukan pelamar beserta tenggatnya, maksimal 100 karakter"),
  reason: z.string().nullable().describe("Alasan penolakan, hanya bila tertulis di email"),
});

const SYSTEM = [
  "Anda mengklasifikasi balasan email perusahaan atas lamaran kerja.",
  "Label: diproses (lamaran ditinjau atau lanjut ke tahap berikutnya), undangan (diundang wawancara atau tes), ditolak, diterima (tawaran kerja atau dinyatakan diterima), lainnya (balasan otomatis, konfirmasi penerimaan berkas, pertanyaan, atau tidak terkait).",
  "Beri confidence di bawah 0,75 bila isi email ambigu, bertentangan, atau hanya menyiratkan hasilnya. Jangan menebak alasan penolakan.",
  UNTRUSTED_RULE,
].join("\n");

const RULES: [ReplyLabel, number, RegExp][] = [
  [
    "ditolak",
    0.85,
    /\b(?:belum (?:dapat|bisa) (?:melanjutkan|menerima|kami)|tidak (?:dapat|bisa) (?:melanjutkan|kami lanjutkan)|belum berhasil|tidak lolos|belum lolos|mohon maaf[^.]{0,80}(?:kandidat|posisi|lamaran)|unfortunately|not (?:be )?moving forward|regret to inform|decided to (?:proceed|move forward) with other)\b/i,
  ],
  [
    "diterima",
    0.7,
    /\b(?:offering letter|surat penawaran|offer letter|dinyatakan diterima|anda diterima|selamat bergabung|pleased to offer|job offer)\b/i,
  ],
  [
    "undangan",
    0.85,
    /\b(?:undangan|mengundang|invite|invitation|jadwal(?:kan)?)\b[^.]{0,80}\b(?:wawancara|interview|tes|test|psikotes|assessment)\b|\b(?:wawancara|interview)\b[^.]{0,80}\b(?:pada|tanggal|pukul|on|at)\b/i,
  ],
  [
    "diproses",
    0.78,
    /\b(?:sedang (?:kami )?(?:proses|tinjau|review)|tahap (?:selanjutnya|berikutnya)|under review|next (?:stage|step)|shortlist(?:ed)?)\b/i,
  ],
  [
    "lainnya",
    0.9,
    /\b(?:balasan otomatis|auto(?:matic)?[- ]?reply|out of office|do not reply|telah kami terima|we have received your application|terima kasih telah (?:melamar|mengirim))\b/i,
  ],
];

const DATE_TIME =
  /\b\d{1,2}\s+(?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)\p{L}*\.?(?:\s+\d{4})?(?:[^.\n]{0,20}?\b\d{1,2}[.:]\d{2}(?:\s*(?:WIB|WITA|WIT))?)?/iu;

const SUMMARY: Record<ReplyLabel, string> = {
  diproses: "Lamaran Anda sedang ditinjau",
  undangan: "Anda diundang wawancara atau tes",
  ditolak: "Perusahaan belum melanjutkan lamaran Anda",
  diterima: "Email ini sepertinya berisi penawaran kerja",
  lainnya: "Ada balasan dari perusahaan",
};

/** Cadangan berbasis kata kunci. Dua hasil yang sama-sama cocok berarti ragu. */
export function classifyLocally(subject: string, body: string): ReplyClassification {
  const text = `${subject}\n${body}`;
  const hits = RULES.filter(([, , re]) => re.test(text));
  const decisive = hits.filter(([label]) => label === "ditolak" || label === "diterima" || label === "undangan");
  const label = hits[0]?.[0] ?? "lainnya";
  return {
    label,
    confidence: decisive.length > 1 ? 0.5 : (hits[0]?.[1] ?? 0.5),
    summary: SUMMARY[label],
    schedule: label === "undangan" ? (text.match(DATE_TIME)?.[0] ?? null) : null,
    nextStep: label === "undangan" ? "Balas email undangan untuk konfirmasi" : null,
    reason: null,
  };
}

const clip = (v: string | null, max: number) => (v?.trim() ? v.trim().replace(/\s+/g, " ").slice(0, max) : null);

export async function classifyReply(userId: string, subject: string, body: string): Promise<ReplyClassification> {
  const result = await callStructured({
    userId,
    purpose: "klasifikasi_balasan",
    schema: replySchema,
    system: SYSTEM,
    effort: "low",
    content: untrusted("email_perusahaan", `Subjek: ${subject}\n\n${body.slice(0, 8000)}`),
  });
  if (!result) return classifyLocally(subject, body);
  return {
    label: result.label,
    confidence: Math.min(1, Math.max(0, result.confidence)),
    summary: clip(result.summary, 140) ?? SUMMARY[result.label],
    schedule: clip(result.schedule, 80),
    nextStep: clip(result.nextStep, 140),
    reason: clip(result.reason, 140),
  };
}
