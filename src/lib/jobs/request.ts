import type { z } from "zod";

const REQUEST_TIMEOUT = 20_000;

/** Mengambil JSON dari sumber lowongan dan memeriksa bentuknya. */
export async function getJson<T extends z.ZodType>(schema: T, url: string, init?: RequestInit): Promise<z.output<T>> {
  const response = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
  if (!response.ok) throw new Error(`${new URL(url).host} menjawab ${response.status}`);
  return schema.parse(await response.json());
}
