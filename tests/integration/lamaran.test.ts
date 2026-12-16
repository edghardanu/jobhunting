import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import * as transport from "@/lib/email/transport";
import { approveApplication, cancelApplication, confirmAssistedSent, createApplication, retryApplication, setPaused } from "@/lib/applications/service";
import { handleBounce, remindSilentApplications } from "@/lib/applications/send";
import { db, schema } from "@/lib/db/client";
import { processReply, receiveReply } from "@/lib/email/inbound";
import { matchUser } from "@/lib/matching/run";
import { runQueue } from "@/lib/queue/queue";
import { DAY } from "@/lib/time";
import { appOf, drain, eventsOf, makeJob, makeSource, makeUser, outbox, prepareDatabase } from "./helpers";

// Kriteria penerimaan MVP (PRD 11) yang menyangkut mesin lamaran.

let source: string;
beforeAll(async () => {
  await prepareDatabase();
  source = await makeSource();
});

const mailTo = async (address: string) => (await outbox("email")).filter((m) => m.recipient === address);

describe("tinjau dulu", () => {
  it("tidak mengirim apa pun tanpa persetujuan", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: "karir@tinjau.example" });
    await matchUser(userId);
    await drain();
    const app = await appOf(userId, jobId);
    expect(app?.status).toBe("menunggu_persetujuan");
    expect(await mailTo("karir@tinjau.example")).toHaveLength(0);

    await approveApplication(userId, app!.id);
    await drain();
    const sent = await mailTo("karir@tinjau.example");
    expect(sent).toHaveLength(1);
    const after = await appOf(userId, jobId);
    expect(after?.status).toBe("terkirim");
    // F-34 dan F-36.
    expect(sent[0].meta?.replyTo).toBe(`${after!.replyAlias}@balas.uji.example`);
    expect(after?.sentBody).toBe(sent[0].body);
    expect(after?.sentResumeSha256).toHaveLength(64);
  });

  it("lowongan yang dilewati tidak pernah dikirim", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: "karir@lewati.example" });
    await matchUser(userId);
    const app = await appOf(userId, jobId);
    await cancelApplication(userId, app!.id);
    await expect(approveApplication(userId, app!.id)).rejects.toThrow(/sudah berubah/);
    await drain();
    expect(await mailTo("karir@lewati.example")).toHaveLength(0);
  });
});

describe("idempoten", () => {
  it("lowongan yang sama tidak pernah dilamar dua kali", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: "karir@sekali.example" });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => createApplication({ userId, jobId, approvedBy: "pengguna" })),
    );
    expect(new Set(results.map((r) => r.application.id)).size).toBe(1);
    await Promise.all([runQueue(), runQueue(), runQueue()]);
    await drain();
    expect(await mailTo("karir@sekali.example")).toHaveLength(1);
  });

  it("duplikat dari sumber lain tidak direkomendasikan setelah dilamar", async () => {
    const userId = await makeUser();
    const a = await makeJob(source, { company: "PT Kembar Jaya" });
    await createApplication({ userId, jobId: a, approvedBy: "pengguna" });
    const b = await makeJob(await makeSource(), { company: "Kembar Jaya, PT" });
    await matchUser(userId);
    const match = await db.query.matches.findFirst({ where: and(eq(schema.matches.userId, userId), eq(schema.matches.jobId, b)) });
    expect(match).toBeUndefined();
  });
});

describe("pencocokan ulang", () => {
  const states = async (userId: string) =>
    Object.fromEntries((await db.query.matches.findMany({ where: eq(schema.matches.userId, userId) })).map((m) => [m.jobId, m.state]));

  it("usulan yang belum diputuskan tetap tampil sebagai rekomendasi", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { title: "Frontend Developer Ulang", company: "PT Cocok Ulang" });
    await matchUser(userId);
    await matchUser(userId);
    expect((await appOf(userId, jobId))?.status).toBe("menunggu_persetujuan");
    expect((await states(userId))[jobId]).toBe("baru");
  });

  it("usulan ditarik saat perusahaannya dihindari, dan diusulkan lagi bila dikembalikan", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { company: "PT Dihindari Nanti" });
    await matchUser(userId);
    expect((await appOf(userId, jobId))?.status).toBe("menunggu_persetujuan");
    const setBlacklist = (companyBlacklist: string[]) => db.update(schema.preferences).set({ companyBlacklist }).where(eq(schema.preferences.userId, userId));
    await setBlacklist(["Dihindari Nanti"]);
    await matchUser(userId);
    expect(await appOf(userId, jobId)).toBeUndefined();
    expect((await states(userId))[jobId]).toBe("kedaluwarsa");
    await setBlacklist([]);
    await matchUser(userId);
    expect((await states(userId))[jobId]).toBe("baru");
  });

  it("usulan dibatalkan saat lowongannya ditutup", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { company: "PT Cepat Tutup" });
    await matchUser(userId);
    await db.update(schema.jobs).set({ closedAt: new Date() }).where(eq(schema.jobs.id, jobId));
    await matchUser(userId);
    expect((await appOf(userId, jobId))?.status).toBe("dibatalkan");
  });

  it("permintaan persetujuan yang sudah dijawab di web tidak dikirim lagi ke bot", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { company: "PT Dijawab Duluan" });
    const { application } = await createApplication({ userId, jobId, approvedBy: null });
    await approveApplication(userId, application.id);
    await drain();
    const messages = (await outbox("telegram")).filter((m) => m.body.includes("PT Dijawab Duluan"));
    expect(messages.some((m) => m.body.startsWith("Lowongan baru"))).toBe(false);
    expect(messages.length).toBeGreaterThan(0);
  });
});

describe("jeda dan batas harian", () => {
  it("/jeda menghentikan seluruh pengiriman yang belum berjalan, /lanjut meneruskannya", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: "karir@jeda.example" });
    await createApplication({ userId, jobId, approvedBy: "pengguna" });
    await setPaused(userId, true);
    await drain();
    expect(await mailTo("karir@jeda.example")).toHaveLength(0);
    expect((await appOf(userId, jobId))?.status).toBe("antre");
    await setPaused(userId, false);
    await drain();
    expect(await mailTo("karir@jeda.example")).toHaveLength(1);
  });

  it("menunda lamaran di atas batas harian ke hari berikutnya", async () => {
    const userId = await makeUser({ preferences: { dailyLimit: 2 } });
    for (let i = 0; i < 4; i++) {
      await createApplication({ userId, jobId: await makeJob(source), approvedBy: "pengguna" });
    }
    await Promise.all([runQueue(), runQueue()]);
    await drain();
    const apps = await db.query.applications.findMany({ where: eq(schema.applications.userId, userId) });
    expect(apps.filter((a) => a.status === "terkirim")).toHaveLength(2);
    expect(apps.filter((a) => a.status === "antre")).toHaveLength(2);
    const waiting = await db.query.queueJobs.findMany({ where: and(eq(schema.queueJobs.type, "kirim_lamaran"), eq(schema.queueJobs.state, "antre")) });
    expect(waiting.length).toBeGreaterThanOrEqual(2);
    expect(waiting.every((j) => j.runAt > new Date())).toBe(true);
  });
});

describe("otomatis penuh", () => {
  it("hanya mengirim skor di atas ambang dan hanya dengan persetujuan lamar otomatis", async () => {
    const userId = await makeUser({ preferences: { applyMode: "otomatis", scoreThreshold: 80 } });
    const high = await makeJob(source, { applyEmail: "karir@otomatis.example", description: "Menguasai React, TypeScript, Next.js, dan CSS. Minimal S1. Pengalaman minimal 2 tahun." });
    await matchUser(userId);
    expect((await appOf(userId, high))?.status).toBe("menunggu_persetujuan");

    const other = await makeUser({ preferences: { applyMode: "otomatis", scoreThreshold: 80 } });
    await db.insert(schema.consents).values({ id: `izin-${other}`, userId: other, type: "lamar_otomatis", version: "2026-12" });
    await matchUser(other);
    await drain();
    const app = await appOf(other, high);
    expect(app?.approvedBy).toBe("otomatis");
    expect(app?.status).toBe("terkirim");
    const sentMatches = await db
      .select({ score: schema.matches.score, approvedBy: schema.applications.approvedBy })
      .from(schema.applications)
      .innerJoin(schema.matches, and(eq(schema.matches.jobId, schema.applications.jobId), eq(schema.matches.userId, other)))
      .where(eq(schema.applications.userId, other));
    expect(sentMatches.filter((m) => m.approvedBy === "otomatis").every((m) => m.score >= 80)).toBe(true);
  });
});

describe("mode terbantu", () => {
  it("baru ditandai terkirim setelah pengguna mengonfirmasi", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: null, url: "https://contoh-karir.example/1" });
    const { application } = await createApplication({ userId, jobId, approvedBy: "pengguna" });
    expect(application.mode).toBe("terbantu");
    await drain();
    expect((await appOf(userId, jobId))?.status).toBe("antre");
    await confirmAssistedSent(userId, application.id);
    expect((await appOf(userId, jobId))?.status).toBe("terkirim");
  });
});

describe("gagal kirim", () => {
  it("mengulang maksimal 3 kali, memberi tahu pengguna, lalu bisa dikirim ulang", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: "karir@gagal.example" });
    const { application } = await createApplication({ userId, jobId, approvedBy: "pengguna" });
    const spy = vi.spyOn(transport, "sendEmail").mockRejectedValue(new Error("SMTP mati"));
    for (let i = 0; i < 6; i++) {
      await db.update(schema.queueJobs).set({ runAt: new Date(0) }).where(eq(schema.queueJobs.dedupeKey, `kirim:${application.id}:1`));
      await runQueue();
    }
    expect(spy).toHaveBeenCalledTimes(4);
    spy.mockRestore();
    const failed = await appOf(userId, jobId);
    expect(failed?.status).toBe("gagal");
    expect(failed?.sendDay).toBeNull();
    const events = await eventsOf(application.id);
    expect(events.filter((e) => e.status === "gagal")).toHaveLength(1);

    await retryApplication(userId, application.id);
    await drain();
    expect((await appOf(userId, jobId))?.status).toBe("terkirim");
  });

  it("email yang terpental tidak dibiarkan berstatus terkirim", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source);
    await createApplication({ userId, jobId, approvedBy: "pengguna" });
    await drain();
    const app = await appOf(userId, jobId);
    await handleBounce(app!.providerMessageId!, "mailbox tidak ada");
    expect((await appOf(userId, jobId))?.status).toBe("gagal");
  });
});

describe("notifikasi", () => {
  it("setiap perubahan status memicu tepat satu notifikasi", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source);
    await createApplication({ userId, jobId, approvedBy: "pengguna" });
    await Promise.all([runQueue(), runQueue()]);
    await drain();
    const app = await appOf(userId, jobId);
    const events = await eventsOf(app!.id);
    expect(events.map((e) => e.status)).toEqual(["antre", "terkirim"]);
    const rows = await db.query.notifications.findMany({ where: eq(schema.notifications.userId, userId) });
    expect(rows).toHaveLength(events.length);
    expect(rows.every((n) => n.state === "terkirim")).toBe(true);
    const link = await db.query.telegramLinks.findFirst({ where: eq(schema.telegramLinks.userId, userId) });
    const messages = (await outbox("telegram")).filter((m) => m.recipient === link!.chatId);
    expect(messages).toHaveLength(events.length);
  });
});

describe("balasan perusahaan", () => {
  async function sentApplication(domain: string) {
    const userId = await makeUser();
    const jobId = await makeJob(source, { applyEmail: `karir@${domain}` });
    await createApplication({ userId, jobId, approvedBy: "pengguna" });
    await drain();
    return { userId, jobId, app: (await appOf(userId, jobId))! };
  }
  const answer = (alias: string, from: string, text: string, id = `${alias}-${text.length}`) =>
    receiveReply({ providerId: id, to: [`Rekrutmen <${alias}@balas.uji.example>`], from, subject: "Re: Lamaran", text });

  it("undangan dari domain perusahaan mengubah status menjadi diproses dan diteruskan ke pengguna", async () => {
    const { userId, jobId, app } = await sentApplication("balasan-satu.example");
    await answer(app.replyAlias, "HR <hr@mail.balasan-satu.example>", "Kami mengundang Anda wawancara pada 18 Des 2026 pukul 10.00 WIB.");
    await drain();
    const updated = await appOf(userId, jobId);
    expect(updated?.status).toBe("diproses");
    const event = (await eventsOf(app.id)).at(-1)!;
    expect(event.source).toBe("email_perusahaan");
    expect(event.meta?.schedule).toContain("18 Des 2026");
    const user = await db.query.users.findFirst({ where: eq(schema.users.id, userId) });
    const forwarded = await mailTo(user!.email);
    expect(forwarded).toHaveLength(1);
    expect(forwarded[0].meta?.replyTo).toBe("hr@mail.balasan-satu.example");
  });

  it("pengirim dari domain lain tidak mengubah status sendiri", async () => {
    const { userId, jobId, app } = await sentApplication("balasan-dua.example");
    await answer(app.replyAlias, "x@orang-lain.example", "Mohon maaf, kami belum dapat melanjutkan lamaran Anda.");
    await drain();
    expect((await appOf(userId, jobId))?.status).toBe("terkirim");
    expect((await eventsOf(app.id)).at(-1)?.kind).toBe("perlu_konfirmasi");
  });

  it("\"diterima\" selalu menunggu konfirmasi pengguna", async () => {
    const { userId, jobId, app } = await sentApplication("balasan-tiga.example");
    await answer(app.replyAlias, "hr@balasan-tiga.example", "Selamat, Anda diterima. Terlampir offering letter.");
    await drain();
    expect((await appOf(userId, jobId))?.status).toBe("terkirim");
    expect((await eventsOf(app.id)).at(-1)?.meta?.suggestedStatus).toBe("diterima");
  });

  it("webhook yang dikirim ulang tidak menggandakan peristiwa", async () => {
    const { app } = await sentApplication("balasan-empat.example");
    const first = await answer(app.replyAlias, "hr@balasan-empat.example", "Lamaran Anda sedang kami tinjau.", "sama");
    const second = await answer(app.replyAlias, "hr@balasan-empat.example", "Lamaran Anda sedang kami tinjau.", "sama");
    expect(first).not.toBeNull();
    expect(second).toBeNull();
    await drain();
    await processReply(first!);
    expect((await eventsOf(app.id)).filter((e) => e.status === "diproses")).toHaveLength(1);
  });
});

describe("tanpa kabar 14 hari", () => {
  it("mengingatkan sekali dan tidak menganggapnya ditolak", async () => {
    const userId = await makeUser();
    const jobId = await makeJob(source);
    await createApplication({ userId, jobId, approvedBy: "pengguna" });
    await drain();
    const later = new Date(Date.now() + 15 * DAY);
    await remindSilentApplications(later);
    await remindSilentApplications(later);
    const app = await appOf(userId, jobId);
    expect(app?.status).toBe("terkirim");
    expect((await eventsOf(app!.id)).filter((e) => e.kind === "pengingat")).toHaveLength(1);
  });
});
