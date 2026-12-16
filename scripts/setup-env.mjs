import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Membuat .env.local dengan kunci acak. Berkas yang sudah ada tidak diubah.
if (existsSync(".env.local")) {
  console.log(".env.local sudah ada, tidak diubah.");
} else {
  const secret = () => randomBytes(32).toString("base64url");
  const content = readFileSync(".env.example", "utf8")
    .replace("BETTER_AUTH_SECRET=", `BETTER_AUTH_SECRET=${secret()}`)
    .replace("CRON_SECRET=", `CRON_SECRET=${secret()}`)
    .replace("TELEGRAM_WEBHOOK_SECRET=", `TELEGRAM_WEBHOOK_SECRET=${secret()}`);
  writeFileSync(".env.local", content);
  console.log(".env.local dibuat dengan kunci acak.");
}
