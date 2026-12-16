import { and, desc, eq } from "drizzle-orm";
import type { Bot, Context } from "grammy";
import type { Update } from "grammy/types";
import {
  approveApplication,
  cancelApplication,
  confirmAssistedSent,
  createApplication,
  ensureLetter,
  resolveMode,
  retryApplication,
  setPaused,
  setStatusByUser,
  type UserStatus,
} from "../applications/service";
import { EDUCATION_OPTIONS, EXPERIENCE_OPTIONS, labelOf, WORK_MODE_OPTIONS } from "../constants/options";
import { STATUS_LABEL } from "../constants/status";
import { db, schema } from "../db/client";
import { resolveReply } from "../email/inbound";
import { env } from "../env";
import { AppError } from "../errors";
import { formatSalary } from "../format";
import { reportError } from "../log";
import { hitRateLimit } from "../rate-limit";
import { MINUTE } from "../time";
import { redeemLinkToken, unlink } from "./link";
import {
  assistedMessage,
  detailMessage,
  esc,
  letterMessage,
  recommendationMessage,
  recommendationsMessage,
  statusListMessage,
  type BotMessage,
} from "./messages";
import { createBot } from "./transport";

export const COMMANDS = [
  { command: "lowongan", description: "Rekomendasi terbaru" },
  { command: "status", description: "Daftar lamaran dan statusnya" },
  { command: "detail", description: "Rincian satu lamaran" },
  { command: "preferensi", description: "Ringkasan preferensi" },
  { command: "jeda", description: "Hentikan lamar otomatis" },
  { command: "lanjut", description: "Lanjutkan lamar otomatis" },
  { command: "putus", description: "Putuskan akun" },
  { command: "bantuan", description: "Daftar perintah" },
];

const HELP = ["Perintah yang tersedia", "/start - Menghubungkan akun", ...COMMANDS.map((c) => `/${c.command} - ${c.description}`)].join("\n");

const NOT_LINKED = `Akun belum terhubung. Buka ${env.APP_URL}/pengaturan#telegram lalu tekan Hubungkan Telegram.`;

type Linked = { userId: string; timezone: string };

async function linkedUser(ctx: Context): Promise<Linked | null> {
  if (!ctx.chat || ctx.chat.type !== "private") return null;
  const [row] = await db
    .select({ userId: schema.telegramLinks.userId, timezone: schema.users.timezone })
    .from(schema.telegramLinks)
    .innerJoin(schema.users, eq(schema.users.id, schema.telegramLinks.userId))
    .where(and(eq(schema.telegramLinks.chatId, String(ctx.chat.id)), eq(schema.telegramLinks.isActive, true)));
  return row ?? null;
}

const options = (message: BotMessage) => ({
  parse_mode: "HTML" as const,
  link_preview_options: { is_disabled: true },
  reply_markup: message.keyboard,
});

const reply = (ctx: Context, message: BotMessage) => ctx.reply(message.text, options(message));

async function findByCode(userId: string, code: string) {
  const [row] = await db
    .select({ application: schema.applications, job: schema.jobs })
    .from(schema.applications)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
    .where(and(eq(schema.applications.userId, userId), eq(schema.applications.code, code.toUpperCase())));
  return row ?? null;
}

async function findMatch(userId: string, matchId: string) {
  const [row] = await db
    .select({ match: schema.matches, job: schema.jobs })
    .from(schema.matches)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.matches.jobId))
    .where(and(eq(schema.matches.userId, userId), eq(schema.matches.id, matchId)));
  return row ?? null;
}

async function sendDetail(ctx: Context, user: Linked, code: string) {
  const row = await findByCode(user.userId, code);
  if (!row) return void (await ctx.reply("Lamaran tidak ditemukan. Ketik /status untuk melihat kodenya."));
  const events = await db.query.applicationEvents.findMany({
    where: eq(schema.applicationEvents.applicationId, row.application.id),
    orderBy: schema.applicationEvents.createdAt,
  });
  await reply(ctx, detailMessage(row.application, row.job, events, user.timezone));
}

async function sendRecommendations(ctx: Context, user: Linked) {
  const rows = await db
    .select({ match: schema.matches, job: schema.jobs })
    .from(schema.matches)
    .innerJoin(schema.jobs, eq(schema.jobs.id, schema.matches.jobId))
    .where(and(eq(schema.matches.userId, user.userId), eq(schema.matches.state, "baru")))
    .orderBy(desc(schema.matches.score))
    .limit(5);
  await reply(ctx, recommendationsMessage(rows));
}

/** Mengganti isi pesan yang tombolnya baru ditekan, supaya tidak bisa ditekan dua kali. */
async function replaceMessage(ctx: Context, message: BotMessage) {
  await ctx.editMessageText(message.text, options(message));
}

/** Surat mode C menyusul sebagai pesan terpisah supaya mudah disalin. */
async function sendLetter(ctx: Context, application: typeof schema.applications.$inferSelect, job: typeof schema.jobs.$inferSelect) {
  const letter = application.sentBody ?? (await ensureLetter(application.id));
  await reply(ctx, letterMessage(application, job, letter));
}

type Answer = (text?: string) => Promise<void>;

async function handleButton(ctx: Context, user: Linked, data: string, answer: Answer): Promise<string | undefined> {
  const [action, ref = "", extra = ""] = data.split(":");
  const { userId } = user;

  if (action === "r") {
    await sendRecommendations(ctx, user);
    return;
  }
  if (action === "c") {
    const status = extra === "-" ? null : (extra as UserStatus);
    if (status && !["diproses", "ditolak", "diterima"].includes(status)) return;
    await resolveReply(userId, ref, status, true);
    await replaceMessage(ctx, { text: status ? `Status diperbarui: ${STATUS_LABEL[status]}.` : "Baik, status tidak diubah." });
    return "Tersimpan";
  }
  if (action === "j" || action === "n" || action === "x") {
    const found = await findMatch(userId, ref);
    if (!found) return "Lowongan tidak ditemukan";
    const title = `<b>${esc(found.job.title)}</b> di ${esc(found.job.company)}`;
    if (action === "j") {
      await reply(ctx, recommendationMessage(found.match, found.job, resolveMode(found.job)));
      return;
    }
    if (action === "x") {
      await db.update(schema.matches).set({ state: "dilewati", updatedAt: new Date() }).where(eq(schema.matches.id, ref));
      await replaceMessage(ctx, { text: `Dilewati\n${title}` });
      return "Dilewati";
    }
    const { application } = await createApplication({ userId, jobId: found.job.id, approvedBy: "pengguna", shownInTelegram: true });
    await replaceMessage(
      ctx,
      application.mode === "terbantu"
        ? assistedMessage(application, found.job)
        : { text: `Disetujui, masuk antrean kirim\n${title}` },
    );
    await answer("Disetujui");
    if (application.mode === "terbantu") await sendLetter(ctx, application, found.job);
    return;
  }

  const row = await findByCode(userId, ref);
  if (!row) return "Lamaran tidak ditemukan";
  const { application, job } = row;
  const title = `<b>${esc(job.title)}</b> di ${esc(job.company)}`;
  switch (action) {
    case "a": {
      const updated = await approveApplication(userId, application.id, true);
      await replaceMessage(
        ctx,
        updated.mode === "terbantu" ? assistedMessage(updated, job) : { text: `Disetujui, masuk antrean kirim\n${title}` },
      );
      await answer("Disetujui");
      if (updated.mode === "terbantu") await sendLetter(ctx, updated, job);
      return;
    }
    case "s":
      await cancelApplication(userId, application.id, true);
      await replaceMessage(ctx, { text: `Dilewati\n${title}` });
      return "Dilewati";
    case "m":
      await confirmAssistedSent(userId, application.id, true);
      await replaceMessage(ctx, { text: `Lamaran terkirim\n${title}\nKabari kami lewat /detail_${application.code} bila ada balasan.` });
      return "Ditandai terkirim";
    case "t":
      await retryApplication(userId, application.id);
      return "Dikirim ulang";
    case "l":
      // Membuat surat bisa lebih lama dari batas jawaban tombol Telegram.
      await answer();
      await sendLetter(ctx, application, job);
      return;
    case "d":
      await sendDetail(ctx, user, ref);
      return;
    case "u":
      if (!["diproses", "ditolak", "diterima"].includes(extra)) return;
      await setStatusByUser(userId, application.id, extra as UserStatus, { shownInTelegram: true });
      await replaceMessage(ctx, { text: `Status diperbarui: ${STATUS_LABEL[extra as UserStatus]}\n${title}` });
      return "Tersimpan";
  }
}

function register(bot: Bot) {
  bot.use(async (ctx, next) => {
    if (ctx.chat?.type !== "private") return;
    if (!(await hitRateLimit(`tg:${ctx.chat.id}`, 30, MINUTE))) return;
    await next();
  });

  bot.command("start", async (ctx) => {
    const token = ctx.match.trim();
    if (!token) {
      const user = await linkedUser(ctx);
      return void (await ctx.reply(user ? HELP : NOT_LINKED));
    }
    const userId = await redeemLinkToken(token, { id: String(ctx.chat.id), username: ctx.from?.username });
    await ctx.reply(
      userId
        ? "Akun terhubung. Kabar lamaran akan dikirim ke sini.\nKetik /lowongan untuk melihat rekomendasi atau /bantuan untuk daftar perintah."
        : "Tautan sudah dipakai atau kedaluwarsa. Buat tautan baru di Pengaturan, lalu coba lagi.",
    );
  });
  bot.command("bantuan", (ctx) => ctx.reply(HELP));

  const withUser = (handler: (ctx: Context, user: Linked) => Promise<unknown>) => async (ctx: Context) => {
    const user = await linkedUser(ctx);
    if (!user) return void (await ctx.reply(NOT_LINKED));
    await handler(ctx, user);
  };

  bot.command("lowongan", withUser(sendRecommendations));
  bot.command(
    "status",
    withUser(async (ctx, user) => {
      const rows = await db
        .select({ application: schema.applications, job: schema.jobs })
        .from(schema.applications)
        .innerJoin(schema.jobs, eq(schema.jobs.id, schema.applications.jobId))
        .where(eq(schema.applications.userId, user.userId))
        .orderBy(desc(schema.applications.updatedAt))
        .limit(8);
      await reply(ctx, statusListMessage(rows));
    }),
  );
  // Menerima "/detail KODE" dan "/detail_KODE" yang bisa langsung ditekan.
  bot.hears(/^\/detail(?:@\w+)?(?:[_\s]+([A-Za-z0-9]{4,8}))?\s*$/, (ctx) =>
    withUser(async (c, user) => {
      const code = ctx.match[1];
      if (!code) return c.reply("Tulis kodenya, misalnya /detail A7K2QX. Kode ada di /status.");
      return sendDetail(c, user, code);
    })(ctx),
  );
  bot.command(
    "preferensi",
    withUser(async (ctx, user) => {
      const p = await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.userId) });
      if (!p?.completedAt) return ctx.reply(`Preferensi belum diisi. Lengkapi di ${env.APP_URL}/onboarding`);
      return ctx.reply(
        [
          "Preferensi Anda",
          `Minat: ${p.jobTitles.join(", ")}`,
          `Gaji: ${formatSalary(p.salaryMin, p.salaryMax)}`,
          `Lokasi: ${p.locations.join(", ") || "tidak dibatasi"} (${p.workModes.map((m) => labelOf(WORK_MODE_OPTIONS, m)).join(", ")})`,
          `Pengalaman: ${labelOf(EXPERIENCE_OPTIONS, p.minExperience)}`,
          `Pendidikan: ${labelOf(EDUCATION_OPTIONS, p.minEducation)}`,
          `Mode: ${p.applyMode === "otomatis" ? `otomatis penuh, skor ${p.scoreThreshold} ke atas` : "tinjau dulu"}, maksimal ${p.dailyLimit} per hari`,
          `Ubah: ${env.APP_URL}/pengaturan#preferensi`,
        ].join("\n"),
        { link_preview_options: { is_disabled: true } },
      );
    }),
  );
  bot.command(
    "jeda",
    withUser(async (ctx, user) => {
      await setPaused(user.userId, true);
      await ctx.reply("Lamar otomatis dijeda. Lamaran yang masih antre tidak akan dikirim. Ketik /lanjut untuk melanjutkan.");
    }),
  );
  bot.command(
    "lanjut",
    withUser(async (ctx, user) => {
      await setPaused(user.userId, false);
      await ctx.reply("Lamar otomatis dilanjutkan.");
    }),
  );
  bot.command(
    "putus",
    withUser(async (ctx, user) => {
      await unlink(user.userId);
      await ctx.reply("Akun diputus. Notifikasi berhenti sampai Anda menghubungkannya lagi.");
    }),
  );

  bot.on("callback_query:data", async (ctx) => {
    const user = await linkedUser(ctx);
    if (!user) return void (await ctx.answerCallbackQuery({ text: "Akun belum terhubung", show_alert: true }));
    let answered = false;
    const answer = async (text?: string, alert = false) => {
      if (answered) return;
      answered = true;
      await ctx.answerCallbackQuery(text ? { text, show_alert: alert } : undefined);
    };
    try {
      await answer(await handleButton(ctx, user, ctx.callbackQuery.data, answer));
    } catch (error) {
      if (!(error instanceof AppError)) await reportError("telegram.tombol", error);
      await answer(error instanceof AppError ? error.message : "Terjadi gangguan. Coba lagi sebentar lagi.", true);
    }
  });

  bot.on("message:text", async (ctx) => {
    const url = ctx.message.text.match(/https?:\/\/\S+/)?.[0];
    if (url) {
      return void (await ctx.reply(
        `Untuk mencocokkan lowongan ini, lengkapi datanya di:\n${env.APP_URL}/lowongan/tambah?url=${encodeURIComponent(url)}`,
        { link_preview_options: { is_disabled: true } },
      ));
    }
    await ctx.reply("Saya belum mengerti pesan itu. Ketik /bantuan untuk daftar perintah.");
  });
}

export const getBot = () => createBot(register);

export async function handleUpdate(update: Update) {
  const bot = getBot();
  if (!bot.isInited()) await bot.init();
  await bot.handleUpdate(update);
}
