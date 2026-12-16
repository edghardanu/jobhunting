import { InlineKeyboard } from "grammy";
import { APPLY_MODE, canTransition, STATUS_LABEL, type ApplicationStatus } from "../constants/status";
import type { schema } from "../db/client";
import { env } from "../env";
import { formatDate, jobSalary } from "../format";
import { placeLine } from "../job-text";

type Application = typeof schema.applications.$inferSelect;
type Job = typeof schema.jobs.$inferSelect;
type Event = typeof schema.applicationEvents.$inferSelect;
type Match = typeof schema.matches.$inferSelect;

export type BotMessage = { text: string; keyboard?: InlineKeyboard };

export const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** Telegram menolak tombol tautan ke localhost, jadi tautannya ditulis di teks. */
const publicUrl = env.APP_URL.startsWith("https://");

function webLink(keyboard: InlineKeyboard, label: string, path: string) {
  if (publicUrl) keyboard.url(label, `${env.APP_URL}${path}`);
  return publicUrl ? "" : `\n${env.APP_URL}${path}`;
}

const jobLine = (job: Job) => `<b>${esc(clip(job.title, 80))}</b> di ${esc(clip(job.company, 60))}`;

const salaryLine = (job: Job) => jobSalary(job, "");

/** Kredit sumber untuk lowongan yang dilamar di situs lain. Telegram menjadikan nama domain sebagai tautan. */
const sourceLine = (job: Job) => job.applyMethod === "situs" && job.url && `Sumber: ${new URL(job.url).hostname.replace(/^www\./, "")}`;

/** DESIGN 6: persetujuan lamaran. */
export function approvalMessage(application: Application, job: Job, match: Match | undefined): BotMessage {
  const action = APPLY_MODE[application.mode];
  const keyboard = new InlineKeyboard()
    .text(action.action, `a:${application.code}`)
    .text("Lewati", `s:${application.code}`)
    .row()
    .text("Lihat surat", `l:${application.code}`);
  const lines = [
    match ? `Lowongan baru, ${match.score}% cocok` : "Lowongan baru",
    jobLine(job),
    `${esc(clip(placeLine(job), 70))}, ${salaryLine(job)}`,
    match && `Alasan: ${esc(clip(match.reasons.highlights.slice(0, 2).join(". "), 110))}`,
    `Cara lamar: ${action.label.toLowerCase()}`,
    sourceLine(job),
    job.fraudReasons.length > 0 && `Perhatikan: ${esc(clip(job.fraudReasons.join(". "), 110))}`,
  ];
  return { text: lines.filter(Boolean).join("\n"), keyboard };
}

const channel = (mode: Application["mode"]) => ({ email: "email", api: "mitra", terbantu: "situs asal" })[mode];

/** PRD 5.7: tabel rata kiri dengan label sejajar. */
function table(rows: [string, string | null | undefined][]) {
  const visible = rows.filter((r): r is [string, string] => Boolean(r[1]));
  return `<pre>${visible.map(([k, v]) => `${k.padEnd(10)}: ${esc(clip(v, 120))}`).join("\n")}</pre>`;
}

function detailButton(application: Application) {
  return new InlineKeyboard().text("Lihat detail", `d:${application.code}`);
}

export function eventMessage(event: Event, application: Application, job: Job, match: Match | undefined, timezone: string): BotMessage {
  const meta = event.meta ?? {};

  if (event.kind === "perlu_konfirmasi") {
    const keyboard = new InlineKeyboard();
    const options = (["diproses", "ditolak", "diterima"] as const).filter((s) => canTransition(application.status, s));
    options.forEach((s, i) => {
      keyboard.text(meta.suggestedStatus === s ? `Ya, ${STATUS_LABEL[s].toLowerCase()}` : STATUS_LABEL[s], `c:${event.id}:${s}`);
      if (i % 2 === 1) keyboard.row();
    });
    keyboard.row().text("Belum ada perubahan", `c:${event.id}:-`);
    return {
      text: [
        "Ada balasan yang perlu Anda pastikan",
        jobLine(job),
        `Isi: ${esc(clip(event.detail, 120))}`,
        meta.schedule && `Jadwal: ${esc(meta.schedule)}`,
        "Email lengkapnya sudah kami teruskan. Apa status lamaran ini sekarang?",
      ]
        .filter(Boolean)
        .join("\n"),
      keyboard,
    };
  }
  if (event.kind === "pengingat") {
    return {
      text: ["Belum ada kabar 14 hari", jobLine(job), "Ini belum tentu ditolak. Anda bisa menanyakan kabarnya ke perusahaan."].join("\n"),
      keyboard: detailButton(application),
    };
  }
  if (event.kind === "catatan") {
    return {
      text: ["Balasan baru dari perusahaan", jobLine(job), `Isi: ${esc(clip(event.detail, 120))}`, "Email lengkapnya sudah kami teruskan."].join("\n"),
      keyboard: detailButton(application),
    };
  }

  switch (event.status) {
    case "menunggu_persetujuan":
      return approvalMessage(application, job, match);
    case "antre":
      if (application.mode === "terbantu") return assistedMessage(application, job);
      return {
        text: [
          application.approvedBy === "otomatis" ? "Lamaran otomatis masuk antrean" : "Lamaran masuk antrean",
          jobLine(job),
          `Segera dikirim lewat ${channel(application.mode)}.`,
        ].join("\n"),
        keyboard: detailButton(application),
      };
    case "terkirim":
      return {
        text: ["Lamaran terkirim", jobLine(job), `Lewat: ${channel(application.mode)}`, "Kami kabari bila ada balasan."].join("\n"),
        keyboard: detailButton(application),
      };
    case "diproses":
      return {
        text: [
          "🟡 Lamaran diproses",
          table([
            ["Posisi", job.title],
            ["Perusahaan", job.company],
            ["Dilamar", application.sentAt ? `${formatDate(application.sentAt, timezone)} (${channel(application.mode)})` : null],
            ["Detail", event.detail],
            ["Jadwal", meta.schedule],
            ["Langkah", meta.nextStep],
          ]),
        ].join("\n"),
        keyboard: detailButton(application),
      };
    case "diterima":
      return {
        text: [
          "🟢 Lamaran diterima",
          jobLine(job),
          `Detail: ${esc(clip(event.detail, 120))}`,
          meta.nextStep && `Langkah: ${esc(meta.nextStep)}`,
        ]
          .filter(Boolean)
          .join("\n"),
        keyboard: detailButton(application),
      };
    case "ditolak":
      return {
        text: ["🔴 Belum lolos", jobLine(job), `Alasan: ${meta.reason ? esc(meta.reason) : "tidak disebutkan perusahaan"}`].join("\n"),
        keyboard: new InlineKeyboard().text("Lihat lowongan serupa", "r"),
      };
    case "gagal": {
      const keyboard = new InlineKeyboard().text("Kirim ulang", `t:${application.code}`).text("Lihat detail", `d:${application.code}`);
      return { text: ["Email tidak terkirim", jobLine(job), `Detail: ${esc(clip(event.detail, 120))}`].join("\n"), keyboard };
    }
    case "dibatalkan":
      return { text: ["Lamaran dibatalkan", jobLine(job), esc(clip(event.detail, 120))].join("\n") };
  }
}

/** Mode C: tautan dan ringkasan jawaban. Suratnya dikirim sebagai pesan terpisah supaya mudah disalin. */
export function assistedMessage(application: Application, job: Job): BotMessage {
  const keyboard = new InlineKeyboard();
  if (job.url) keyboard.url("Buka lowongan", job.url).row();
  keyboard.text("Lihat surat", `l:${application.code}`).text("Sudah saya lamar", `m:${application.code}`);
  const pick = ["Total pengalaman", "Pendidikan terakhir", "Ekspektasi gaji"];
  const answers = application.answers.filter((a) => pick.includes(a.label));
  return {
    text: [
      "Lamaran siap, tinggal Anda kirim",
      jobLine(job),
      ...answers.map((a) => `${a.label}: ${esc(clip(a.value, 80))}`),
      "Buka lowongan, tempel surat dan jawaban, lalu tekan Sudah saya lamar.",
    ].join("\n"),
    keyboard,
  };
}

export function letterMessage(application: Application, job: Job, letter: string): BotMessage {
  return { text: [`Surat untuk ${jobLine(job)}`, "", esc(clip(letter, 3500))].join("\n") };
}

export function recommendationsMessage(rows: { match: Match; job: Job }[]): BotMessage {
  if (!rows.length) {
    return { text: "Belum ada yang cocok. Coba tambah lokasi atau longgarkan range gaji lewat /preferensi." };
  }
  const keyboard = new InlineKeyboard();
  rows.forEach(({ match }, i) => {
    keyboard.text(`Lihat ${i + 1}`, `j:${match.id}`);
    if (i % 2 === 1) keyboard.row();
  });
  return {
    text: ["Rekomendasi terbaru", ...rows.map(({ match, job }, i) => `${i + 1}. ${jobLine(job)}, ${match.score}%`)].join("\n"),
    keyboard,
  };
}

export function recommendationMessage(match: Match, job: Job, mode: Application["mode"]): BotMessage {
  const action = APPLY_MODE[mode];
  const keyboard = new InlineKeyboard().text(action.action, `n:${match.id}`).text("Lewati", `x:${match.id}`);
  const link = publicUrl ? (keyboard.row().url("Lihat detail", `${env.APP_URL}/lowongan/${job.id}`), "") : `\n${env.APP_URL}/lowongan/${job.id}`;
  const missing = match.reasons.missingSkills.slice(0, 4);
  return {
    text:
      [
        `${match.score}% cocok`,
        jobLine(job),
        `${esc(clip(placeLine(job), 70))}, ${salaryLine(job)}`,
        `Alasan: ${esc(clip(match.reasons.highlights.join(". "), 110))}`,
        missing.length > 0 && `Kurang: ${esc(missing.join(", "))}`,
        `Cara lamar: ${action.label.toLowerCase()}`,
        sourceLine(job),
      ]
        .filter(Boolean)
        .join("\n") + link,
    keyboard,
  };
}

const ICON: Partial<Record<ApplicationStatus, string>> = { diproses: "🟡 ", ditolak: "🔴 ", diterima: "🟢 " };
export const statusText = (status: ApplicationStatus) => `${ICON[status] ?? ""}${STATUS_LABEL[status]}`;

export function statusListMessage(rows: { application: Application; job: Job }[]): BotMessage {
  if (!rows.length) return { text: "Belum ada lamaran. Ketik /lowongan untuk melihat rekomendasi." };
  return {
    text: [
      "Lamaran Anda",
      ...rows.map(({ application, job }) => `${statusText(application.status)}: ${esc(clip(job.title, 50))}, ${esc(clip(job.company, 40))}\n/detail_${application.code}`),
    ].join("\n"),
  };
}

export function detailMessage(application: Application, job: Job, events: Event[], timezone: string): BotMessage {
  const keyboard = new InlineKeyboard();
  const { code, status, mode } = application;
  if (status === "menunggu_persetujuan") keyboard.text(APPLY_MODE[mode].action, `a:${code}`).text("Lewati", `s:${code}`).row();
  if (status === "antre" && mode === "terbantu") {
    if (job.url) keyboard.url("Buka lowongan", job.url).row();
    keyboard.text("Sudah saya lamar", `m:${code}`).row();
  }
  if (status === "gagal") keyboard.text("Kirim ulang", `t:${code}`).row();
  if (status === "terkirim" || status === "diproses") {
    (["diproses", "ditolak", "diterima"] as const)
      .filter((s) => canTransition(status, s))
      .forEach((s, i) => {
        keyboard.text(`Tandai ${STATUS_LABEL[s].toLowerCase()}`, `u:${code}:${s}`);
        if (i % 2 === 1) keyboard.row();
      });
    keyboard.row();
  }
  keyboard.text("Lihat surat", `l:${code}`);
  const link = webLink(keyboard, "Buka di web", `/lamaran/${application.id}`);
  const recent = events.slice(-5);
  return {
    text:
      [
        `${statusText(status)} (${code})`,
        jobLine(job),
        ...recent.map((e) => `${formatDate(e.createdAt, timezone)}: ${esc(clip(e.detail || STATUS_LABEL[e.status], 90))}`),
      ].join("\n") + link,
    keyboard,
  };
}

export function digestMessage(items: { event: Event; job: Job }[]): BotMessage {
  const waiting = items.filter((i) => i.event.kind === "status" && i.event.status === "menunggu_persetujuan").length;
  const rest = items.filter((i) => !(i.event.kind === "status" && i.event.status === "menunggu_persetujuan"));
  const keyboard = new InlineKeyboard();
  const link = webLink(keyboard, "Buka lamaran", "/lamaran");
  return {
    text:
      [
        "Ringkasan harian",
        waiting > 0 && `${waiting} lowongan menunggu persetujuan Anda`,
        ...rest.slice(0, 5).map(({ event, job }) => `${statusText(event.status)}: ${esc(clip(job.title, 45))}, ${esc(clip(job.company, 35))}`),
        rest.length > 5 && `dan ${rest.length - 5} kabar lain`,
      ]
        .filter(Boolean)
        .join("\n") + link,
    keyboard: publicUrl ? keyboard : undefined,
  };
}
