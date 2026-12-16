import { Resend } from "resend";
import { db, schema } from "../db/client";
import { env, features, localMode } from "../env";
import { createId } from "../ids";

export type OutgoingEmail = {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
  /** Kunci yang sama tidak akan terkirim dua kali oleh penyedia. */
  idempotencyKey?: string;
};

let resend: Resend | undefined;
export const resendClient = () => (resend ??= new Resend(env.RESEND_API_KEY));

export async function sendEmail(mail: OutgoingEmail): Promise<{ id: string }> {
  if (features.email) {
    const { data, error } = await resendClient().emails.send(
      {
        from: mail.from,
        to: mail.to,
        replyTo: mail.replyTo,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: mail.attachments,
      },
      mail.idempotencyKey ? { idempotencyKey: mail.idempotencyKey } : undefined,
    );
    if (error) throw new Error(`Resend: ${error.message}`);
    return { id: data.id };
  }
  if (localMode) {
    const id = `lokal-${createId()}`;
    await db.insert(schema.localOutbox).values({
      id,
      channel: "email",
      recipient: mail.to,
      subject: mail.subject,
      body: mail.text,
      meta: {
        from: mail.from,
        replyTo: mail.replyTo ?? null,
        attachments: mail.attachments?.map((a) => ({ name: a.filename, size: a.content.byteLength })) ?? [],
        idempotencyKey: mail.idempotencyKey ?? null,
      },
    });
    return { id };
  }
  throw new Error("Layanan email belum dikonfigurasi (RESEND_API_KEY).");
}

/** Nama tampilan yang aman untuk header email. */
export function mailbox(name: string, address: string) {
  const clean = name.replace(/["\\<>\r\n,;:@]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return clean ? `"${clean}" <${address}>` : address;
}
