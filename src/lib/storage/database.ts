import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { and, count, eq, sum } from "drizzle-orm";
import { db, schema } from "../db/client";
import { secret } from "../env";
import { hmac, safeEqual } from "../ids";
import { DOWNLOAD_TTL_SECONDS, PDF_MIME, UPLOAD_TTL_SECONDS, type Storage } from "./index";

/**
 * Penyimpanan CV di database, dipakai selama object storage tidak dikonfigurasi.
 * Berkas dipecah supaya muat dalam batas isi permintaan hosting serverless (Vercel 4,5 MB).
 * Setiap potongan dienkripsi AES-256-GCM dan diakses lewat URL bertanda tangan.
 */
export const PART_BYTES = 2 * 1024 * 1024;

const f = schema.fileParts;
const cipherKey = () => createHash("sha256").update(`berkas:${secret()}`).digest();
/** Mengikat potongan pada berkas dan urutannya, jadi tidak bisa ditukar di database. */
const identity = (key: string, part: number) => Buffer.from(`${key}:${part}`);

function encrypt(key: string, part: number, data: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(), iv).setAAD(identity(key, part));
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

function decrypt(key: string, part: number, raw: Buffer) {
  const decipher = createDecipheriv("aes-256-gcm", cipherKey(), raw.subarray(0, 12)).setAAD(identity(key, part));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}

const sign = (op: string, key: string, exp: number, extra: string) => hmac(secret(), [op, key, exp, extra].join("\n"));

function signedUrl(op: "put" | "get", key: string, ttl: number, extra: string) {
  const exp = Date.now() + ttl * 1000;
  const params = new URLSearchParams({ op, key, exp: String(exp), extra, sig: sign(op, key, exp, extra) });
  return `/api/storage/file?${params}`;
}

export function verifyFileUrl(params: URLSearchParams, op: "put" | "get") {
  const key = params.get("key") ?? "";
  const exp = Number(params.get("exp"));
  const extra = params.get("extra") ?? "";
  const valid =
    params.get("op") === op && exp > Date.now() && safeEqual(params.get("sig") ?? "", sign(op, key, exp, extra));
  return valid ? { key, extra } : null;
}

/** Ukuran potongan ke-`part` dari berkas sebesar `total`, atau null bila potongan itu tidak ada. */
export function partSize(total: number, part: number) {
  if (!Number.isInteger(part) || part < 0 || part * PART_BYTES >= total) return null;
  return Math.min(PART_BYTES, total - part * PART_BYTES);
}

/** Menyimpan satu potongan. Mengirim ulang potongan yang sama hanya menimpanya. */
export async function writePart(key: string, part: number, data: Buffer) {
  const values = { data: encrypt(key, part, data), sizeBytes: data.byteLength };
  await db.insert(f).values({ key, part, ...values }).onConflictDoUpdate({ target: [f.key, f.part], set: values });
}

/** Dibaca satu per satu, karena database membatasi ukuran satu jawaban. */
export async function* readParts(key: string) {
  for (let part = 0; ; part++) {
    const [row] = await db.select({ data: f.data }).from(f).where(and(eq(f.key, key), eq(f.part, part)));
    if (!row) {
      if (part === 0) throw new Error("Berkas tidak ditemukan");
      return;
    }
    yield decrypt(key, part, row.data);
  }
}

export const databaseStorage: Storage = {
  async createUploadUrl(key, sizeBytes) {
    return {
      url: signedUrl("put", key, UPLOAD_TTL_SECONDS, String(sizeBytes)),
      headers: { "Content-Type": PDF_MIME },
      partBytes: PART_BYTES,
    };
  },
  async createDownloadUrl(key, fileName) {
    return signedUrl("get", key, DOWNLOAD_TTL_SECONDS, fileName);
  },
  async size(key) {
    const [row] = await db.select({ parts: count(), bytes: sum(f.sizeBytes).mapWith(Number) }).from(f).where(eq(f.key, key));
    return row.parts ? row.bytes : null;
  },
  async read(key) {
    const parts: Buffer[] = [];
    for await (const part of readParts(key)) parts.push(part);
    return Buffer.concat(parts);
  },
  async remove(key) {
    await db.delete(f).where(eq(f.key, key));
  },
};
