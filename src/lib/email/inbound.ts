import { and, eq, isNull } from "drizzle-orm";
import { classifyReply, type ReplyLabel } from "../ai/classify";
import { changeStatus, getOwnedApplication, recordEvent, setStatusByUser, type UserStatus } from "../applications/service";
import { canTransition, type ApplicationStatus } from "../constants/status";
import { db, schema } from "../db/client";
import { withTx } from "../db/tx";
import { env } from "../env";
import { notFound } from "../errors";
import { createId } from "../ids";
import { log } from "../log";
import { enqueue } from "../queue/queue";
import { mailbox, sendEmail } from "./transport";

export type InboundEmail = { providerId: string; to: string[]; from: string; subject: string; text: string };

/** Di bawah nilai ini status tidak diubah: pengguna yang ditanya. */
export const CONFIDENCE_THRESHOLD = 0.75;

const addressOf = (value: string) => (value.match(/<([^>]+)>/)?.[1] ?? value).trim().toLowerCase();

/** Menyimpan balasan perekrut yang masuk ke alamat unik lamaran (F-34). */
export async function receiveReply(mail: InboundEmail) {
  const suffix = `@${env.EMAIL_REPLY_DOMAIN.toLowerCase()}`;
  const alias = mail.to
    .map(addressOf)
    .find((a) => a.endsWith(suffix))
    ?.slice(0, -suffix.length);
  if (!alias) return null;
  const application = await db.query.applications.findFirst({ where: eq(schema.applications.replyAlias, alias) });
  if (!application) {
    log("warn", "balasan.alias_tidak_dikenal");
    return null;
  }
  const [row] = await db
    .insert(schema.inboundEmails)
    .values({
      id: createId(),
      providerId: mail.providerId,
      applicationId: application.id,
      fromAddress: addressOf(mail.from).slice(0, 320),
      subject: mail.subject.slice(0, 300),
      body: mail.text.slice(0, 50_000),
    })
    .onConflictDoNothing({ target: schema.inboundEmails.providerId })
    .returning();
  if (row) await enqueue("proses_balasan", { inboundId: row.id }, { dedupeKey: `balasan:${row.id}` });
  return row?.id ?? null;
}

/** Domain utama, misalnya hr.contoh.co.id menjadi contoh.co.id. */
export function rootDomain(address: string) {
  const labels = (address.split("@")[1] ?? "").split(".");
  const secondLevel =
    /^(?:co|or|ac|go|web|sch|my|net|com)$/.test(labels.at(-2) ?? "") && (labels.at(-1) ?? "").length === 2;
  return labels.slice(secondLevel ? -3 : -2).join(".");
}

const TARGET: Record<ReplyLabel, ApplicationStatus | null> = {
  diproses: "diproses",
  undangan: "diproses",
  ditolak: "ditolak",
  diterima: "diterima",
  lainnya: null,
};

export async function processReply(inboundId: string) {
  const t = schema.inboundEmails;
  const mail = await db.query.inboundEmails.findFirst({ where: eq(t.id, inboundId) });
  if (!mail || mail.label) return;
  const application = await db.query.applications.findFirst({ where: eq(schema.applications.id, mail.applicationId) });
  if (!application) return;
  const [user, job] = await Promise.all([
    db.query.users.findFirst({ where: eq(schema.users.id, application.userId) }),
    db.query.jobs.findFirst({ where: eq(schema.jobs.id, application.jobId) }),
  ]);
  if (!user || !job) return;

  if (!mail.forwardedAt) {
    await sendEmail({
      from: mailbox(`${job.company} via LamarOtomatis`, env.EMAIL_FROM_ADDRESS),
      to: user.email,
      replyTo: mail.fromAddress,
      subject: `Balasan lamaran ${job.title}: ${mail.subject || "tanpa subjek"}`,
      text: [
        `Balasan dari ${mail.fromAddress} untuk lamaran ${job.title} di ${job.company}.`,
        "Balas email ini untuk menjawab langsung ke pengirimnya.",
        "",
        "----------",
        mail.body,
      ].join("\n"),
      idempotencyKey: `terusan-${mail.id}`,
    });
    await db.update(t).set({ forwardedAt: new Date() }).where(and(eq(t.id, mail.id), isNull(t.forwardedAt)));
  }

  const result = await classifyReply(user.id, mail.subject, mail.body);
  // Pengirim dari domain lain bisa sah (sistem rekrutmen), tetapi tidak cukup untuk mengubah status sendiri.
  const trustedSender = application.sentTo
    ? rootDomain(application.sentTo) === rootDomain(mail.fromAddress)
    : false;
  const confidence = trustedSender ? result.confidence : Math.min(result.confidence, 0.6);
  const target = TARGET[result.label];
  const meta = {
    schedule: result.schedule,
    nextStep: result.nextStep,
    reason: result.reason,
    inboundEmailId: mail.id,
    ...(target ? { suggestedStatus: target } : {}),
  };

  const allowed = target !== null && canTransition(application.status, target);
  // "Diterima" selalu dikonfirmasi pengguna, seberapa pun yakinnya klasifikasi.
  if (allowed && target !== "diterima" && confidence >= CONFIDENCE_THRESHOLD) {
    await changeStatus(application, {
      to: target,
      detail: result.summary,
      source: "email_perusahaan",
      confidence,
      meta,
    });
    await db
      .update(t)
      .set({ label: result.label, confidence, resolvedAt: new Date() })
      .where(eq(t.id, mail.id));
    return;
  }

  await withTx(async (tx) => {
    await recordEvent(tx, {
      application,
      kind: allowed ? "perlu_konfirmasi" : "catatan",
      status: application.status,
      detail: result.summary,
      source: "email_perusahaan",
      confidence,
      meta,
    });
    await tx
      .update(t)
      .set({ label: result.label, confidence, resolvedAt: allowed ? null : new Date() })
      .where(eq(t.id, mail.id));
  });
}

/** Jawaban pengguna atas klasifikasi yang ragu. Null berarti status tidak berubah. */
export async function resolveReply(
  userId: string,
  eventId: string,
  answer: UserStatus | null,
  shownInTelegram = false,
) {
  const event = await db.query.applicationEvents.findFirst({ where: eq(schema.applicationEvents.id, eventId) });
  if (!event || event.kind !== "perlu_konfirmasi") throw notFound("Pertanyaan");
  const application = await getOwnedApplication(userId, event.applicationId);
  if (answer && canTransition(application.status, answer)) {
    const sameAsSuggested = event.meta?.suggestedStatus === answer;
    await setStatusByUser(userId, application.id, answer, {
      note: sameAsSuggested ? event.detail : undefined,
      meta: sameAsSuggested ? (event.meta ?? undefined) : undefined,
      shownInTelegram,
    });
  }
  if (event.meta?.inboundEmailId) {
    await db
      .update(schema.inboundEmails)
      .set({ resolvedAt: new Date() })
      .where(eq(schema.inboundEmails.id, event.meta.inboundEmailId));
  }
  return application.id;
}
