import { randomBytes } from "node:crypto";
import { PDFDocument, StandardFonts } from "pdf-lib";

export const SAMPLE_CV = [
  "RINA PUTRI LESTARI",
  "Frontend Developer",
  "Jakarta Selatan | 0812-3456-7890 | rina.putri@example.com",
  "",
  "Ringkasan",
  "Frontend developer dengan pengalaman membangun aplikasi web memakai React dan TypeScript.",
  "",
  "Pengalaman Kerja",
  "Frontend Developer - PT Contoh Kreasi",
  "Jan 2024 - Sekarang",
  "• Membangun dashboard internal dengan React, TypeScript, dan Tailwind CSS.",
  "• Menulis pengujian otomatis dengan Jest.",
  "Web Developer Intern - CV Contoh Media",
  "Jul 2023 - Des 2023",
  "• Mengelola situs WordPress milik klien.",
  "",
  "Pendidikan",
  "Universitas Contoh Nusantara",
  "S1 Teknik Informatika, 2019 - 2023",
  "",
  "Keahlian",
  "JavaScript, TypeScript, React, Next.js, HTML, CSS, Git, Figma",
];

/** `padding` menambah data acak di dalam PDF, untuk menguji berkas besar. */
export async function makePdf(lines: string[] = SAMPLE_CV, padding = 0) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  lines.forEach((line, i) => page.drawText(line, { x: 50, y: 790 - i * 18, size: 11, font }));
  if (padding) doc.context.register(doc.context.stream(randomBytes(padding)));
  return Buffer.from(await doc.save());
}
