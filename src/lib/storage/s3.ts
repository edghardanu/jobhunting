import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../env";
import { DOWNLOAD_TTL_SECONDS, PDF_MIME, UPLOAD_TTL_SECONDS, type Storage } from "./index";

let client: S3Client | undefined;
const s3 = () =>
  (client ??= new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: Boolean(env.S3_ENDPOINT),
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
    // Presigned PUT dari browser tidak menghitung checksum tambahan.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  }));

const Bucket = env.S3_BUCKET;

export const s3Storage: Storage = {
  async createUploadUrl(key, sizeBytes) {
    const command = new PutObjectCommand({
      Bucket,
      Key: key,
      ContentType: PDF_MIME,
      ContentLength: sizeBytes,
      ServerSideEncryption: env.S3_SSE === "AES256" ? "AES256" : undefined,
    });
    const url = await getSignedUrl(s3(), command, {
      expiresIn: UPLOAD_TTL_SECONDS,
      // Ukuran dan tipe ikut ditandatangani: berkas lain ditolak oleh storage.
      signableHeaders: new Set(["content-type", "content-length", "host"]),
    });
    return { url, headers: { "Content-Type": PDF_MIME } };
  },
  createDownloadUrl(key, fileName) {
    return getSignedUrl(
      s3(),
      new GetObjectCommand({
        Bucket,
        Key: key,
        ResponseContentType: PDF_MIME,
        ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      }),
      { expiresIn: DOWNLOAD_TTL_SECONDS },
    );
  },
  async size(key) {
    try {
      const head = await s3().send(new HeadObjectCommand({ Bucket, Key: key }));
      return head.ContentLength ?? null;
    } catch (error) {
      if (error instanceof NotFound) return null;
      throw error;
    }
  },
  async read(key) {
    const object = await s3().send(new GetObjectCommand({ Bucket, Key: key }));
    return Buffer.from(await object.Body!.transformToByteArray());
  },
  async remove(key) {
    await s3().send(new DeleteObjectCommand({ Bucket, Key: key }));
  },
};
