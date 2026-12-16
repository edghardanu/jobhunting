import { extractTextItems, getDocumentProxy } from "unpdf";
import { MAX_CV_BYTES } from "../constants/options";
import { PDF_MESSAGE, type PdfProblem } from "./messages";

export class PdfError extends Error {
  constructor(readonly problem: PdfProblem) {
    super(PDF_MESSAGE[problem]);
    this.name = "PdfError";
  }
}

/** F-11: tanda berkas PDF harus ada di 1024 byte pertama. */
export function hasPdfSignature(bytes: Uint8Array) {
  return Buffer.from(bytes.subarray(0, 1024)).includes("%PDF-");
}

const ACTIVE_CONTENT = /\/(?:JavaScript|Launch|RichMedia)\b/;
const MAX_PAGES = 20;

type PdfDocument = Awaited<ReturnType<typeof getDocumentProxy>>;

/** Skrip, aksi menjalankan program, atau lampiran tidak wajar ada di CV. */
async function hasActiveContent(document: PdfDocument, bytes: Buffer) {
  if (await document.hasJSActions()) return true;
  const attachments: unknown = await document.getAttachments();
  if (attachments instanceof Map ? attachments.size > 0 : attachments && Object.keys(attachments).length > 0) return true;
  // Isi stream terkompresi dibuang supaya byte acak tidak terbaca sebagai kata kunci.
  const structure = bytes.toString("latin1").replace(/stream\r?\n[\s\S]*?endstream/g, "");
  return ACTIVE_CONTENT.test(structure);
}

export async function readPdf(bytes: Buffer): Promise<{ text: string; pages: number }> {
  if (bytes.byteLength > MAX_CV_BYTES) throw new PdfError("terlalu_besar");
  if (!hasPdfSignature(bytes)) throw new PdfError("bukan_pdf");

  let document: PdfDocument;
  try {
    // pdf.js mengambil alih buffer, jadi berikan salinannya.
    document = await getDocumentProxy(new Uint8Array(bytes));
  } catch (error) {
    throw new PdfError(error instanceof Error && error.name === "PasswordException" ? "terkunci" : "rusak");
  }

  try {
    if (await hasActiveContent(document, bytes)) throw new PdfError("berbahaya");
    const pages = Math.min(document.numPages, MAX_PAGES);
    const { items } = await extractTextItems(document, {
      pages: Array.from({ length: pages }, (_, i) => i + 1),
    });
    const text = items.map((page) => toLines(page)).join("\n");
    return { text, pages: document.numPages };
  } finally {
    await document.loadingTask.destroy();
  }
}

type Item = { str: string; x: number; y: number; width: number; height: number };

/** Menyusun potongan teks menjadi baris berdasarkan posisi vertikalnya. */
export function toLines(items: Item[]) {
  const lines: { y: number; items: Item[] }[] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const tolerance = Math.max(2, item.height * 0.4);
    const line = lines.find((l) => Math.abs(l.y - item.y) <= tolerance);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  return lines
    .sort((a, b) => b.y - a.y)
    .map((line) => {
      let out = "";
      let end: number | null = null;
      for (const item of line.items.sort((a, b) => a.x - b.x)) {
        const gap = end === null ? 0 : item.x - end;
        if (end !== null) out += gap > item.height * 2 ? "  " : gap > 0.8 ? " " : "";
        out += item.str;
        end = item.x + item.width;
      }
      return out.trim();
    })
    .join("\n");
}
