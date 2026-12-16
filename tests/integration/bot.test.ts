import { eq } from "drizzle-orm";
import type { Update } from "grammy/types";
import { beforeAll, describe, expect, it } from "vitest";
import { createApplication } from "@/lib/applications/service";
import { db, schema } from "@/lib/db/client";
import { matchUser } from "@/lib/matching/run";
import { handleUpdate } from "@/lib/telegram/bot";
import { createLinkToken } from "@/lib/telegram/link";
import { MINUTE } from "@/lib/time";
import { appOf, drain, makeJob, makeSource, makeUser, outbox, prepareDatabase } from "./helpers";

let source: string;
beforeAll(async () => {
  await prepareDatabase();
  source = await makeSource();
});

let updateId = 1;
const now = () => Math.floor(Date.now() / 1000);
const say = (chatId: number, text: string, type: "private" | "group" = "private") => {
  const command = text.match(/^\/\w+/)?.[0];
  return handleUpdate({
    update_id: updateId++,
    message: {
      message_id: updateId,
      date: now(),
      chat: type === "private" ? { id: chatId, type, first_name: "Uji" } : { id: chatId, type, title: "Grup" },
      from: { id: chatId, is_bot: false, first_name: "Uji" },
      text,
      entities: command ? [{ type: "bot_command", offset: 0, length: command.length }] : undefined,
    },
  } as Update);
};
const tap = (chatId: number, data: string) =>
  handleUpdate({
    update_id: updateId++,
    callback_query: { id: String(updateId), from: { id: chatId, is_bot: false, first_name: "Uji" }, chat_instance: "1", data, message: { message_id: 1, date: now(), chat: { id: chatId, type: "private", first_name: "Uji" }, text: "-" } },
  } as Update);

const inbox = async (chatId: number) => (await outbox("telegram")).filter((m) => m.recipient === String(chatId)).map((m) => m.body);
const last = async (chatId: number) => (await inbox(chatId)).at(-1) ?? "";
const chatOf = async (userId: string) => Number((await db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, userId) }))!.chatId);

describe("menghubungkan akun", () => {
  it("token hanya berlaku sekali", async () => {
    const userId = await makeUser({ telegram: false });
    const { token } = await createLinkToken(userId);
    await say(501, `/start ${token}`);
    expect(await last(501)).toContain("Akun terhubung");
    await say(502, `/start ${token}`);
    expect(await last(502)).toContain("sudah dipakai atau kedaluwarsa");
    expect(await chatOf(userId)).toBe(501);
  });

  it("token kedaluwarsa setelah 10 menit", async () => {
    const userId = await makeUser({ telegram: false });
    const { token, expiresAt } = await createLinkToken(userId);
    expect(expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(10 * MINUTE);
    await db.update(schema.telegramLinkTokens).set({ expiresAt: new Date(Date.now() - 1) }).where(eq(schema.telegramLinkTokens.userId, userId));
    await say(503, `/start ${token}`);
    expect(await last(503)).toContain("kedaluwarsa");
  });

  it("chat yang belum terhubung tidak mendapat data apa pun", async () => {
    for (const command of ["/lowongan", "/status", "/preferensi", "/detail ABC123"]) {
      await say(504, command);
      expect(await last(504)).toContain("Akun belum terhubung");
    }
  });

  it("mengabaikan grup", async () => {
    await say(505, "/status", "group");
    expect(await inbox(505)).toEqual([]);
  });

  it("/putus menghentikan notifikasi", async () => {
    const userId = await makeUser();
    const chat = await chatOf(userId);
    await say(chat, "/putus");
    expect(await db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, userId) })).toBeUndefined();
  });
});

describe("persetujuan dari bot", () => {
  it("menampilkan rekomendasi, lalu tombol Lamar mengirim lamaran", async () => {
    const userId = await makeUser();
    const chat = await chatOf(userId);
    const jobId = await makeJob(source, { title: "React Developer", company: "PT Bot Satu" });
    await matchUser(userId);
    await say(chat, "/lowongan");
    expect(await last(chat)).toContain("PT Bot Satu");

    const { application } = await createApplication({ userId, jobId, approvedBy: null });
    await tap(chat, `a:${application.code}`);
    await drain();
    expect((await appOf(userId, jobId))?.status).toBe("terkirim");
    await say(chat, `/detail_${application.code}`);
    expect(await last(chat)).toContain("Terkirim");
  });

  it("tombol dan kode milik pengguna lain tidak bisa dipakai", async () => {
    const owner = await makeUser();
    const stranger = await chatOf(await makeUser());
    const jobId = await makeJob(source, { company: "PT Bot Dua" });
    const { application } = await createApplication({ userId: owner, jobId, approvedBy: null });
    for (const action of ["a", "s", "d", "l", "u"]) await tap(stranger, `${action}:${application.code}:diterima`);
    await say(stranger, `/detail ${application.code}`);
    expect(await last(stranger)).toContain("Lamaran tidak ditemukan");
    await drain();
    expect((await appOf(owner, jobId))?.status).toBe("menunggu_persetujuan");
  });

  it("tanda HTML dari lowongan tidak merusak pesan", async () => {
    const userId = await makeUser();
    const chat = await chatOf(userId);
    await makeJob(source, { title: "React <i>& Vue</i> Developer", company: "PT A&B <b>Digital</b>" });
    await matchUser(userId);
    await say(chat, "/lowongan");
    const body = await last(chat);
    expect(body).toContain("PT A&amp;B");
    expect(body).not.toContain("<i>");
  });

  it("pesan persetujuan paling banyak 8 baris dan tanpa nomor telepon atau email", async () => {
    const userId = await makeUser();
    const chat = await chatOf(userId);
    const jobId = await makeJob(source, { company: "PT Bot Tiga" });
    await matchUser(userId);
    await createApplication({ userId, jobId, approvedBy: null });
    await drain();
    for (const message of await inbox(chat)) {
      expect(message.split("\n").length).toBeLessThanOrEqual(9);
      expect(message).not.toMatch(/081234567890|rina@uji\.example/);
    }
  });
});
