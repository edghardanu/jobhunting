import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db/client";
import { receiveReply } from "@/lib/email/inbound";
import { features, localMode } from "@/lib/env";
import { notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";

const body = z.object({ emailId: z.string().max(60), text: z.string().trim().min(5).max(5000) });

/** Simulator lokal: membalas email lamaran seolah-olah dari perusahaan. */
export const POST = userRoute({}, async ({ req, user }) => {
  if (!localMode || features.email) throw notFound("Halaman");
  const { emailId, text } = await readJson(req, body);
  const mail = await db.query.localOutbox.findFirst({ where: eq(schema.localOutbox.id, emailId) });
  const replyTo = typeof mail?.meta?.replyTo === "string" ? mail.meta.replyTo : null;
  const application = await db.query.applications.findFirst({
    where: eq(schema.applications.providerMessageId, emailId),
    columns: { userId: true },
  });
  if (!mail || !replyTo || application?.userId !== user.id) throw notFound("Email lamaran");
  await receiveReply({
    providerId: `lokal-${createId()}`,
    to: [replyTo],
    from: mail.recipient,
    subject: `Re: ${mail.subject}`,
    text,
  });
});
