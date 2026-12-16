import { createUpload } from "@/lib/cv/resumes";
import { readJson, userRoute } from "@/lib/http";
import { uploadSchema } from "@/lib/validation";

export const POST = userRoute({ perMinute: 10 }, async ({ req, user }) => {
  const { fileName, sizeBytes } = await readJson(req, uploadSchema);
  return createUpload(user.id, fileName, sizeBytes);
});
