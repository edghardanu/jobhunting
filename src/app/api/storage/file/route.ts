import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/lib/db/client";
import { features } from "@/lib/env";
import { PDF_MIME } from "@/lib/storage";
import { databaseStorage, partSize, readParts, verifyFileUrl, writePart } from "@/lib/storage/database";

/** Unggah dan unduh CV yang disimpan di database. Dengan object storage, browser langsung ke sana. */
const denied = () =>
  NextResponse.json({ error: { code: "tautan_tidak_sah", message: "Tautan tidak sah atau kedaluwarsa." } }, { status: 403 });

export async function PUT(req: NextRequest) {
  const target = features.objectStorage ? null : verifyFileUrl(req.nextUrl.searchParams, "put");
  if (!target) return denied();
  const part = Number(req.nextUrl.searchParams.get("part") ?? "0");
  const expected = partSize(Number(target.extra), part);
  if (expected === null || Number(req.headers.get("content-length") ?? expected) !== expected) return denied();
  // Setelah diperiksa, isi CV tidak boleh ditimpa lagi walau tautannya belum kedaluwarsa.
  const open = await db.query.resumes.findFirst({
    where: and(eq(schema.resumes.storageKey, target.key), eq(schema.resumes.parseStatus, "menunggu_unggah")),
    columns: { id: true },
  });
  if (!open) return denied();
  const body = Buffer.from(await req.arrayBuffer());
  if (body.byteLength !== expected) return denied();
  await writePart(target.key, part, body);
  return new NextResponse(null, { status: 200 });
}

export async function GET(req: NextRequest) {
  const target = features.objectStorage ? null : verifyFileUrl(req.nextUrl.searchParams, "get");
  if (!target) return denied();
  const size = await databaseStorage.size(target.key);
  if (size === null) return NextResponse.json({ error: { code: "tidak_ditemukan", message: "Berkas tidak ditemukan." } }, { status: 404 });
  // Dialirkan per potongan: jawaban yang utuh juga terkena batas ukuran hosting.
  const parts = readParts(target.key);
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await parts.next();
        if (done) controller.close();
        else controller.enqueue(new Uint8Array(value));
      } catch (error) {
        controller.error(error);
      }
    },
  });
  return new NextResponse(stream, {
    headers: {
      "Content-Type": PDF_MIME,
      "Content-Length": String(size),
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(target.extra)}`,
      "Cache-Control": "no-store",
    },
  });
}
