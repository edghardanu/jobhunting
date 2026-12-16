/** Pemanggil API untuk komponen klien. Melempar ApiError berisi pesan siap tampil. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function api<T = { ok: true }>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "tidak_terhubung", "Tidak bisa terhubung. Periksa koneksi internet Anda lalu coba lagi.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error ?? {};
    if (response.status === 401) window.location.assign("/masuk");
    if (error.code === "perlu_persetujuan") window.location.assign("/persetujuan");
    throw new ApiError(response.status, error.code ?? "galat", error.message ?? "Terjadi gangguan. Coba lagi sebentar lagi.", error.fields);
  }
  return data as T;
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Terjadi gangguan. Coba lagi sebentar lagi.";
