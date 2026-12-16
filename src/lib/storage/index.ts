import { features } from "../env";
import { databaseStorage } from "./database";
import { s3Storage } from "./s3";

/** Dengan `partBytes`, berkas dikirim per potongan ke `url` ditambah parameter `part`. */
export type UploadTarget = { url: string; headers: Record<string, string>; partBytes?: number };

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

export const storage = (): Storage => (features.objectStorage ? s3Storage : databaseStorage);
