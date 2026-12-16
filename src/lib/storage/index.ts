import { features, localMode } from "../env";
import { localStorage } from "./local";
import { s3Storage } from "./s3";

export type UploadTarget = { url: string; headers: Record<string, string> };

export interface Storage {
  /** URL bertanda tangan berumur pendek, terikat pada ukuran dan tipe berkas. */
  createUploadUrl(key: string, sizeBytes: number): Promise<UploadTarget>;
  createDownloadUrl(key: string, fileName: string): Promise<string>;
  size(key: string): Promise<number | null>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
}

export const UPLOAD_TTL_SECONDS = 10 * 60;
export const DOWNLOAD_TTL_SECONDS = 2 * 60;
export const PDF_MIME = "application/pdf";

export function storage(): Storage {
  if (features.objectStorage) return s3Storage;
  if (localMode) return localStorage;
  throw new Error("Penyimpanan berkas belum dikonfigurasi (S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY).");
}
