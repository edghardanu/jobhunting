// Mendaftarkan webhook bot ke {APP_URL}/api/telegram/webhook. Tambahkan --hapus untuk mencabutnya.
const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret, APP_URL } = process.env;
const remove = process.argv.includes("--hapus");
if (!token || !secret || !APP_URL) {
  console.error("Isi TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET, dan APP_URL dulu.");
  process.exit(1);
}
if (!remove && !APP_URL.startsWith("https://")) {
  console.error("Telegram hanya menerima webhook https. Untuk localhost, pakai: npm run bot:poll");
  process.exit(1);
}

const call = async (method, params = {}) => {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const body = await response.json();
  if (!body.ok) throw new Error(`${method}: ${body.description}`);
  return body.result;
};

if (remove) {
  await call("deleteWebhook");
  console.log("Webhook dicabut.");
} else {
  const url = new URL("/api/telegram/webhook", APP_URL).toString();
  await call("setWebhook", { url, secret_token: secret, allowed_updates: ["message", "callback_query", "my_chat_member"] });
  await call("setMyCommands", {
    commands: [
      { command: "lowongan", description: "Rekomendasi terbaru" },
      { command: "status", description: "Daftar lamaran dan statusnya" },
      { command: "detail", description: "Rincian satu lamaran" },
      { command: "preferensi", description: "Ringkasan preferensi" },
      { command: "jeda", description: "Hentikan lamar otomatis" },
      { command: "lanjut", description: "Lanjutkan lamar otomatis" },
      { command: "putus", description: "Putuskan akun" },
      { command: "bantuan", description: "Daftar perintah" },
    ],
  });
  const me = await call("getMe");
  console.log(`Webhook @${me.username} aktif di ${url}. Isi TELEGRAM_BOT_USERNAME=${me.username}.`);
}
