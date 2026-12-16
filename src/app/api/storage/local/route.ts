import { NextResponse, type NextRequest } from "next/server";
import { MAX_CV_BYTES } from "@/lib/constants/options";
import { features, localMode } from "@/lib/env";
import { PDF_MIME, storage } from "@/lib/storage";
import { verifyLocalUrl, writeLocalFile } from "@/lib/storage/local";

/** Pengganti object storage saat pengembangan lokal. Tidak aktif di lingkungan lain. */
const enabled = () => localMode && !features.objectStorage;
const denied = () => NextResponse.json({ error: { code: "tautan_tidak_sah", message: "Tautan tidak sah atau kedaluwarsa." } }, { status: 403 });

export async function PUT(req: NextRequest) {
  const target = enabled() ? verifyLocalUrl(req.nextUrl.searchParams, "put") : null;
  if (!target) return denied();
  const body = Buffer.from(await req.arrayBuffer());
  if (body.byteLength !== Number(target.extra) || body.byteLength > MAX_CV_BYTES) return denied();
  await writeLocalFile(target.key, body);
  return new NextResponse(null, { status: 200 });
}

export async function GET(req: NextRequest) {
  const target = enabled() ? verifyLocalUrl(req.nextUrl.searchParams, "get") : null;
  if (!target) return denied();
  const file = await storage().read(target.key);
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": PDF_MIME,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(target.extra)}`,
      "Cache-Control": "no-store",
    },
  });
}
