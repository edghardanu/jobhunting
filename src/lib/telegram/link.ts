import { and, eq, gt, isNull, ne } from "drizzle-orm";
import { db, schema } from "../db/client";
import { withTx } from "../db/tx";
import { createToken, sha256 } from "../ids";
import { MINUTE } from "../time";
import { botUsername } from "./transport";

const TOKEN_TTL = 10 * MINUTE;

/** Tautan sekali pakai, berlaku 10 menit. Hanya hash token yang disimpan. */
export async function createLinkToken(userId: string) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + TOKEN_TTL);
  const t = schema.telegramLinkTokens;
  await db.delete(t).where(and(eq(t.userId, userId), isNull(t.usedAt)));
  await db.insert(t).values({ tokenHash: sha256(token), userId, expiresAt });
  return { token, url: `https://t.me/${botUsername()}?start=${token}`, expiresAt };
}

export async function redeemLinkToken(token: string, chat: { id: string; username?: string }) {
  return withTx(async (tx) => {
    const t = schema.telegramLinkTokens;
    const now = new Date();
    const [used] = await tx
      .update(t)
      .set({ usedAt: now })
      .where(and(eq(t.tokenHash, sha256(token)), isNull(t.usedAt), gt(t.expiresAt, now)))
      .returning({ userId: t.userId });
    if (!used) return null;
    const l = schema.telegramLinks;
    // Satu chat hanya untuk satu akun.
    await tx.delete(l).where(and(eq(l.chatId, chat.id), ne(l.userId, used.userId)));
    await tx
      .insert(l)
      .values({ userId: used.userId, chatId: chat.id, username: chat.username, linkedAt: now, isActive: true })
      .onConflictDoUpdate({
        target: l.userId,
        set: { chatId: chat.id, username: chat.username ?? null, linkedAt: now, isActive: true },
      });
    return used.userId;
  });
}

export async function unlink(userId: string) {
  await db.delete(schema.telegramLinks).where(eq(schema.telegramLinks.userId, userId));
}
