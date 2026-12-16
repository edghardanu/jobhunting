import { z } from "zod";
import { resolveReply } from "@/lib/email/inbound";
import { readJson, userRoute } from "@/lib/http";

const body = z.object({ answer: z.enum(["diproses", "ditolak", "diterima"]).nullable() });

export const POST = userRoute({}, async ({ req, user, params }) => {
  const { answer } = await readJson(req, body);
  await resolveReply(user.id, params.eventId, answer);
});
