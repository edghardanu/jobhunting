import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { Bot, type Context, GrammyError } from "grammy";
import type { BotFullInfo } from "grammy/types";
import { db, schema } from "../db/client";
import { env, features, localMode } from "../env";
import type { BotMessage } from "./messages";

const LOCAL_BOT = {
  id: 1,
  is_bot: true,
  first_name: "LamarOtomatis",
  username: "lamarotomatis_lokal_bot",
} as BotFullInfo;

export const usesLocalBot = !features.telegram && localMode;

/**
 * Tanpa token bot, panggilan API dicatat di kotak keluar lokal sehingga seluruh alur
 * bot bisa dicoba dari halaman /dev/kotak-keluar.
 */
function attachLocalTransport(bot: Bot) {
  bot.api.config.use(async (_previous, method, payload) => {
    const data = payload as Record<string, unknown>;
    const ok = (result: unknown) => ({ ok: true, result }) as never;
    if (method === "sendMessage") {
      const messageId = randomInt(1, 2 ** 31);
      await db.insert(schema.localOutbox).values({
        id: `tg-${messageId}`,
        channel: "telegram",
        recipient: String(data.chat_id),
        body: String(data.text),
        meta: { keyboard: (data.reply_markup as { inline_keyboard?: unknown } | undefined)?.inline_keyboard ?? null, messageId },
      });
      return ok({ message_id: messageId, date: Math.floor(Date.now() / 1000), chat: { id: Number(data.chat_id), type: "private", first_name: "Lokal" }, text: data.text });
    }
    if (method === "editMessageText") {
      await db
        .update(schema.localOutbox)
        .set({
          body: String(data.text),
          meta: { keyboard: (data.reply_markup as { inline_keyboard?: unknown } | undefined)?.inline_keyboard ?? null, messageId: data.message_id },
        })
        .where(eq(schema.localOutbox.id, `tg-${data.message_id}`));
    }
    return ok(true);
  });
}

let instance: Bot | undefined;

export function createBot(register: (bot: Bot<Context>) => void): Bot {
  if (instance) return instance;
  if (!features.telegram && !localMode) throw new Error("Bot Telegram belum dikonfigurasi (TELEGRAM_BOT_TOKEN).");
  instance = new Bot(env.TELEGRAM_BOT_TOKEN ?? "1:lokal", usesLocalBot ? { botInfo: LOCAL_BOT } : undefined);
  if (usesLocalBot) attachLocalTransport(instance);
  register(instance);
  return instance;
}

export const botUsername = () => env.TELEGRAM_BOT_USERNAME ?? LOCAL_BOT.username;

/** Bot diblokir atau chat dihapus: pengiriman berikutnya tidak akan berhasil. */
export const isUnreachable = (error: unknown) =>
  error instanceof GrammyError && (error.error_code === 403 || /chat not found|user is deactivated/i.test(error.description));

export async function sendBotMessage(bot: Bot, chatId: string, message: BotMessage) {
  await bot.api.sendMessage(Number(chatId), message.text, {
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: message.keyboard,
  });
}
