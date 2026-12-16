import { eq } from "drizzle-orm";
import type { Update } from "grammy/types";
import { z } from "zod";
import { db, schema } from "@/lib/db/client";
import { notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { handleUpdate } from "@/lib/telegram/bot";
import { usesLocalBot } from "@/lib/telegram/transport";

const body = z.union([
  z.object({ text: z.string().trim().min(1).max(300) }),
  z.object({ data: z.string().max(64), messageId: z.number().int() }),
]);

/** Simulator bot lokal: membuat pembaruan seperti yang dikirim Telegram. */
export const POST = userRoute({ perMinute: 60 }, async ({ req, user }) => {
  if (!usesLocalBot) throw notFound("Halaman");
  const input = await readJson(req, body);
  const link = await db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, user.id) });
  const id = Number(link?.chatId) || 1_000_000 + (parseInt(Buffer.from(user.id).toString("hex").slice(0, 10), 16) % 900_000_000);
  const from = { id, is_bot: false, first_name: user.name || "Pengguna" };
  const chat = { id, type: "private" as const, first_name: from.first_name };
  const now = Math.floor(Date.now() / 1000);
  const update_id = Date.now() % 2 ** 31;
  if ("text" in input) {
    const command = input.text.match(/^\/\w+/)?.[0];
    await handleUpdate({
      update_id,
      message: {
        message_id: update_id,
        date: now,
        chat,
        from,
        text: input.text,
        entities: command ? [{ type: "bot_command", offset: 0, length: command.length }] : undefined,
      },
    } as Update);
  } else {
    await handleUpdate({
      update_id,
      callback_query: {
        id: String(update_id),
        from,
        chat_instance: String(id),
        data: input.data,
        message: { message_id: input.messageId, date: now, chat, text: "-" },
      },
    } as Update);
  }
});
