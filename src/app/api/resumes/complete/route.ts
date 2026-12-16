import { z } from "zod";
import { completeUpload } from "@/lib/cv/resumes";
import { readJson, userRoute } from "@/lib/http";

export const maxDuration = 60;

export const POST = userRoute({ perMinute: 10 }, async ({ req, user }) => {
  const { resumeId } = await readJson(req, z.object({ resumeId: z.string().max(40) }));
  const resume = await completeUpload(user.id, resumeId);
  return { id: resume.id, parseStatus: resume.parseStatus };
});
