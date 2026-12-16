import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { secret } from "../env";
import { hmac, safeEqual } from "../ids";
import { DOWNLOAD_TTL_SECONDS, PDF_MIME, UPLOAD_TTL_SECONDS, type Storage } from "./index";

/**
 * Penyimpanan untuk pengembangan di komputer sendiri. Berkas dienkripsi AES-256-GCM
 * dan diakses lewat URL bertanda tangan, sama seperti object storage aslinya.
 */
const ROOT = join(process.cwd(), "data", "files");

const pathOf = (key: string) => join(ROOT, `${createHash("sha256").update(key).digest("hex")}.bin`);
const cipherKey = () => createHash("sha256").update(`berkas:${secret()}`).digest();

function sign(op: string, key: string, exp: number, extra: string) {
  return hmac(secret(), [op, key, exp, extra].join("\n"));
}

function signedUrl(op: "put" | "get", key: string, ttl: number, extra: string) {
  const exp = Date.now() + ttl * 1000;
  const params = new URLSearchParams({ op, key, exp: String(exp), extra, sig: sign(op, key, exp, extra) });
  return `/api/storage/local?${params}`;
}

export function verifyLocalUrl(params: URLSearchParams, op: "put" | "get") {
  const key = params.get("key") ?? "";
  const exp = Number(params.get("exp"));
  const extra = params.get("extra") ?? "";
  const valid =
    params.get("op") === op && exp > Date.now() && safeEqual(params.get("sig") ?? "", sign(op, key, exp, extra));
  return valid ? { key, extra } : null;
}

export async function writeLocalFile(key: string, data: Buffer) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  await mkdir(ROOT, { recursive: true });
  await writeFile(pathOf(key), Buffer.concat([iv, cipher.getAuthTag(), body]));
}

async function readLocalFile(key: string) {
  const raw = await readFile(pathOf(key));
  const decipher = createDecipheriv("aes-256-gcm", cipherKey(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}

export const localStorage: Storage = {
  async createUploadUrl(key, sizeBytes) {
    return {
      url: signedUrl("put", key, UPLOAD_TTL_SECONDS, String(sizeBytes)),
      headers: { "Content-Type": PDF_MIME },
    };
  },
  async createDownloadUrl(key, fileName) {
    return signedUrl("get", key, DOWNLOAD_TTL_SECONDS, fileName);
  },
  async size(key) {
    try {
      return (await readLocalFile(key)).byteLength;
    } catch {
      return null;
    }
  },
  read: readLocalFile,
  async remove(key) {
    await rm(pathOf(key), { force: true });
  },
};
