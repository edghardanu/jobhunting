import { NextResponse, type NextRequest } from "next/server";
import { handleBounce } from "@/lib/applications/send";
import { receiveReply } from "@/lib/email/inbound";
import { resendClient } from "@/lib/email/transport";
import { env, features } from "@/lib/env";
import { stripHtml } from "@/lib/jobs/normalize";
import { reportError } from "@/lib/log";
import { kickQueue } from "@/lib/queue/queue";

export const maxDuration = 60;

/** Webhook Resend: balasan perekrut (email.received) dan email terpental. */
export async function POST(req: NextRequest) {
  if (!features.email || !env.RESEND_WEBHOOK_SECRET) {
    return NextResponse.json({ error: { code: "belum_aktif", message: "Email masuk belum dikonfigurasi." } }, { status: 503 });
  }
  const payload = await req.text();
  let event: ReturnType<ReturnType<typeof resendClient>["webhooks"]["verify"]>;
  try {
    event = resendClient().webhooks.verify({
      payload,
      headers: {
        id: req.headers.get("svix-id") ?? "",
        timestamp: req.headers.get("svix-timestamp") ?? "",
        signature: req.headers.get("svix-signature") ?? "",
      },
      webhookSecret: env.RESEND_WEBHOOK_SECRET,
    });
  } catch {
    return NextResponse.json({ error: { code: "tidak_sah", message: "Tanda tangan tidak sah." } }, { status: 401 });
  }

  try {
    if (event.type === "email.received") {
      const { data, error } = await resendClient().emails.receiving.get(event.data.email_id);
      if (error) throw new Error(`Resend: ${error.message}`);
      await receiveReply({
        providerId: data.id,
        to: [...data.to, ...(data.cc ?? []), ...data.received_for],
        from: data.from,
        subject: data.subject ?? "",
        text: data.text?.trim() || stripHtml(data.html ?? ""),
      });
    } else if (event.type === "email.bounced") {
      await handleBounce(event.data.email_id, event.data.bounce.message);
    } else if (event.type === "email.failed" || event.type === "email.suppressed") {
      await handleBounce(event.data.email_id, event.type);
    }
  } catch (error) {
    // 500 membuat Resend mencoba lagi. Penyimpanannya idempoten berdasarkan id email.
    await reportError("email.masuk", error);
    return NextResponse.json({ error: { code: "galat_server", message: "Gagal diproses." } }, { status: 500 });
  }
  kickQueue();
  return NextResponse.json({ ok: true });
}
