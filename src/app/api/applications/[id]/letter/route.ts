import { editLetter, ensureLetter, getOwnedApplication } from "@/lib/applications/service";
import { readJson, userRoute } from "@/lib/http";
import { letterSchema } from "@/lib/validation";

export const maxDuration = 60;

export const POST = userRoute({ perMinute: 10 }, async ({ user, params }) => {
  const application = await getOwnedApplication(user.id, params.id);
  return { text: await ensureLetter(application.id) };
});

export const PUT = userRoute({}, async ({ req, user, params }) => {
  const { text } = await readJson(req, letterSchema);
  await editLetter(user.id, params.id, text);
});
