import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { activateResume, removeResume } from "@/lib/cv/resumes";
import { db, schema } from "@/lib/db/client";
import { notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";

export const GET = userRoute({}, async ({ user, params }) => {
  const resume = await db.query.resumes.findFirst({
    where: and(eq(schema.resumes.id, params.id), eq(schema.resumes.userId, user.id)),
    columns: { id: true, fileName: true, parseStatus: true, parseError: true, parsedBy: true },
  });
  if (!resume) throw notFound("CV");
  return resume;
});

export const PATCH = userRoute({}, async ({ req, user, params }) => {
  await readJson(req, z.object({ isActive: z.literal(true) }));
  await activateResume(user.id, params.id);
});

export const DELETE = userRoute({}, async ({ user, params }) => ({ result: await removeResume(user.id, params.id) }));
