import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

// Server untuk uji Playwright: database sendiri yang dibuat ulang tiap kali, tanpa layanan luar.
// Memakai hasil "npm run build" yang terakhir.
const port = process.env.PORT ?? "3100";
for (const suffix of ["", "-wal", "-shm"]) rmSync(`data/e2e.db${suffix}`, { force: true });

const off = ["TURSO_AUTH_TOKEN", "RESEND_API_KEY", "RESEND_WEBHOOK_SECRET", "TELEGRAM_BOT_TOKEN", "TELEGRAM_BOT_USERNAME", "ANTHROPIC_API_KEY", "VOYAGE_API_KEY", "S3_BUCKET", "JOOBLE_API_KEY", "CAREERJET_API_KEY", "CLAMAV_HOST", "SENTRY_DSN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];
const env = {
  ...process.env,
  // Nilai kosong mengalahkan .env.local, jadi kunci sungguhan tidak pernah terpakai.
  ...Object.fromEntries(off.map((key) => [key, ""])),
  TURSO_DATABASE_URL: "file:./data/e2e.db",
  APP_URL: `http://localhost:${port}`,
  LOCAL_MODE: "true",
  AI_PROVIDER: "local",
  BETTER_AUTH_SECRET: "kunci-khusus-uji-e2e-minimal-32-karakter",
  CRON_SECRET: "kunci-cron-uji-e2e",
  TELEGRAM_WEBHOOK_SECRET: "kunci-telegram-uji-e2e",
  ADMIN_EMAILS: "admin@uji.example",
  CONTACT_EMAIL: "halo@uji.example",
};

const run = (args) => {
  const { status } = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  if (status) process.exit(status);
};
run(["node_modules/tsx/dist/cli.mjs", "scripts/migrate.ts"]);
run(["node_modules/tsx/dist/cli.mjs", "scripts/seed.ts", "--tanpa-api"]);

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", port], { env, stdio: "inherit" });
server.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.kill());
