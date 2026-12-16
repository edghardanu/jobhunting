import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Setiap berkas uji memakai database sementaranya sendiri dan tidak pernah memanggil layanan luar.
const dir = mkdtempSync(join(tmpdir(), "lamar-uji-"));
Object.assign(process.env, {
  TURSO_DATABASE_URL: `file:${join(dir, "uji.db").replaceAll("\\", "/")}`,
  APP_URL: "http://localhost:3000",
  LOCAL_MODE: "true",
  BETTER_AUTH_SECRET: "kunci-khusus-pengujian-minimal-32-karakter",
  EMAIL_FROM_ADDRESS: "lamaran@uji.example",
  EMAIL_REPLY_DOMAIN: "balas.uji.example",
  AI_PROVIDER: "local",
});
for (const key of ["ANTHROPIC_API_KEY", "RESEND_API_KEY", "TELEGRAM_BOT_TOKEN", "S3_BUCKET", "VOYAGE_API_KEY", "SENTRY_DSN", "ADMIN_EMAILS"]) {
  delete process.env[key];
}
