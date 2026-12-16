import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { beforeAll, describe, expect, it } from "vitest";
import { GET, PUT } from "@/app/api/storage/file/route";
import { completeUpload, createUpload, discardAbandonedUploads, removeResume } from "@/lib/cv/resumes";
import { db, schema } from "@/lib/db/client";
import { storage } from "@/lib/storage";
import { PART_BYTES, partSize } from "@/lib/storage/database";
import { DAY } from "@/lib/time";
import { makePdf } from "../fixtures";
import { drain, makeUser, prepareDatabase } from "./helpers";

beforeAll(prepareDatabase);

const at = (path: string) => `http://localhost:3000${path}`;
const send = (url: string, part: number, body: Buffer) =>
  PUT(new NextRequest(at(`${url}&part=${part}`), { method: "PUT", body: new Uint8Array(body) }));
const partsOf = (key: string) => db.query.fileParts.findMany({ where: eq(schema.fileParts.key, key), orderBy: schema.fileParts.part });
const keyOf = async (id: string) => (await db.query.resumes.findFirst({ where: eq(schema.resumes.id, id) }))!.storageKey;
const slice = (pdf: Buffer, part: number) => pdf.subarray(part * PART_BYTES, (part + 1) * PART_BYTES);

async function begin(pdf: Buffer) {
  const userId = await makeUser();
  const { resumeId, upload } = await createUpload(userId, "besar.pdf", pdf.byteLength);
  return { userId, resumeId, url: upload.url, key: await keyOf(resumeId) };
}

describe("CV di database", () => {
  it("menghitung ukuran setiap potongan", () => {
    expect(partSize(10 * 1024 * 1024, 4)).toBe(PART_BYTES);
    expect(partSize(PART_BYTES + 5, 1)).toBe(5);
    for (const part of [2, -1, 0.5, NaN]) expect(partSize(PART_BYTES + 5, part)).toBeNull();
  });

  it("berkas besar tersimpan terenkripsi dan kembali utuh", async () => {
    const pdf = await makePdf(undefined, PART_BYTES + 1000);
    const { userId, resumeId, url, key } = await begin(pdf);
    for (const part of [0, 1]) expect((await send(url, part, slice(pdf, part))).status).toBe(200);
    expect((await completeUpload(userId, resumeId)).parseStatus).toBe("membaca");
    const rows = await partsOf(key);
    expect(rows).toHaveLength(2);
    expect(Buffer.from(rows[0].data).includes("%PDF-")).toBe(false);

    const response = await GET(new NextRequest(at(await storage().createDownloadUrl(key, "besar.pdf"))));
    expect(response.headers.get("content-length")).toBe(String(pdf.byteLength));
    expect(pdf.equals(Buffer.from(await response.arrayBuffer()))).toBe(true);
    // Isi yang sudah diperiksa tidak bisa ditimpa dengan tautan yang sama.
    expect((await send(url, 0, slice(pdf, 0))).status).toBe(403);
  });

  it("unggahan yang terputus ditolak dengan pesan jelas, lalu bisa dilanjutkan", async () => {
    const pdf = await makePdf(undefined, PART_BYTES + 1000);
    const { userId, resumeId, url } = await begin(pdf);
    await send(url, 0, slice(pdf, 0));
    await expect(completeUpload(userId, resumeId)).rejects.toMatchObject({ status: 409 });
    await send(url, 1, slice(pdf, 1));
    expect((await completeUpload(userId, resumeId)).parseStatus).toBe("membaca");
  });

  it("menolak potongan salah ukuran, di luar berkas, atau dengan tanda tangan palsu", async () => {
    const pdf = await makePdf();
    const { url, key } = await begin(pdf);
    expect((await send(url, 0, pdf.subarray(1))).status).toBe(403);
    expect((await send(url, 1, pdf)).status).toBe(403);
    expect((await send(url.replace(/extra=\d+/, "extra=99999999"), 0, pdf)).status).toBe(403);
    expect(await partsOf(key)).toHaveLength(0);
  });

  it("potongan yang ditukar di database tidak terbaca", async () => {
    const pdf = await makePdf(undefined, PART_BYTES + 1000);
    const { url, key } = await begin(pdf);
    for (const part of [0, 1]) await send(url, part, slice(pdf, part));
    const [first] = await partsOf(key);
    await db.update(schema.fileParts).set({ data: first.data }).where(and(eq(schema.fileParts.key, key), eq(schema.fileParts.part, 1)));
    await expect(storage().read(key)).rejects.toThrow();
  });

  it("berkas ikut terhapus saat CV dihapus, diganti, atau ditinggalkan", async () => {
    const pdf = await makePdf();
    const first = await begin(pdf);
    await send(first.url, 0, pdf);
    const second = await createUpload(first.userId, "baru.pdf", pdf.byteLength);
    expect(await partsOf(first.key)).toHaveLength(0);
    expect((await send(first.url, 0, pdf)).status).toBe(403);

    await send(second.upload.url, 0, pdf);
    const key = await keyOf(second.resumeId);
    await completeUpload(first.userId, second.resumeId);
    await removeResume(first.userId, second.resumeId);
    await drain();
    expect(await partsOf(key)).toHaveLength(0);

    const third = await begin(pdf);
    await send(third.url, 0, pdf);
    await discardAbandonedUploads(new Date());
    expect(await partsOf(third.key)).toHaveLength(1);
    await discardAbandonedUploads(new Date(Date.now() + DAY + 1000));
    expect(await partsOf(third.key)).toHaveLength(0);
  });
});
