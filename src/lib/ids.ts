import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Tanpa huruf/angka yang mudah tertukar.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ID_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

function random(alphabet: string, length: number) {
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length * 2)) {
      if (byte < 256 - (256 % alphabet.length)) out += alphabet[byte % alphabet.length];
      if (out.length === length) break;
    }
  }
  return out;
}

export const createId = () => random(ID_ALPHABET, 20);
export const createCode = () => random(CODE_ALPHABET, 6);
export const createToken = () => randomBytes(24).toString("base64url");

export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
export const hmac = (key: string, data: string) => createHmac("sha256", key).update(data).digest("hex");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
