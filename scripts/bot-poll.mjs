// Menjalankan bot Telegram sungguhan dari localhost: mengambil pembaruan dengan long polling,
// lalu meneruskannya ke webhook aplikasi. Di server, pakai npm run bot:webhook.
const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_WEBHOOK_SECRET: secret, APP_URL = "http://localhost:3000" } = process.env;
if (!token || !secret) {
  console.error("Isi TELEGRAM_BOT_TOKEN dan TELEGRAM_WEBHOOK_SECRET di .env.local dulu.");
  process.exit(1);
}

const call = async (method, params = {}) => {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(60_000),
  });
  const body = await response.json();
  if (!body.ok) throw new Error(body.description);
  return body.result;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const me = await call("getMe");
const hook = await call("getWebhookInfo");
if (hook.url) {
  console.error(`Bot @${me.username} masih memakai webhook ${hook.url}. Hapus dulu dengan: npm run bot:webhook -- --hapus`);
  process.exit(1);
}
console.log(`Bot @${me.username} aktif. Tekan Ctrl+C untuk berhenti.`);

let offset = 0;
for (;;) {
  try {
    const updates = await call("getUpdates", { offset, timeout: 30, allowed_updates: ["message", "callback_query", "my_chat_member"] });
    for (const update of updates) {
      const response = await fetch(new URL("/api/telegram/webhook", APP_URL), {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Telegram-Bot-Api-Secret-Token": secret },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw new Error(`Aplikasi menjawab ${response.status}`);
      offset = update.update_id + 1;
    }
  } catch (error) {
    console.error(error.message);
    await wait(3000);
  }
}
