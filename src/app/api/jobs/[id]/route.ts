import { notFound } from "@/lib/errors";
import { userRoute } from "@/lib/http";
import { getJobForUser } from "@/lib/queries";

export const GET = userRoute({}, async ({ user, params }) => {
  const detail = await getJobForUser(user.id, params.id);
  if (!detail) throw notFound("Lowongan");
  return detail;
});
