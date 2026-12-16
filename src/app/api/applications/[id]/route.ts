import { approveApplication, cancelApplication, confirmAssistedSent, retryApplication, setStatusByUser } from "@/lib/applications/service";
import { notFound } from "@/lib/errors";
import { readJson, userRoute } from "@/lib/http";
import { getApplicationForUser } from "@/lib/queries";
import { applicationActionSchema } from "@/lib/validation";

export const GET = userRoute({}, async ({ user, params }) => {
  const detail = await getApplicationForUser(user.id, params.id);
  if (!detail) throw notFound("Lamaran");
  return detail;
});

export const PATCH = userRoute({}, async ({ req, user, params }) => {
  const input = await readJson(req, applicationActionSchema);
  const run = {
    setujui: () => approveApplication(user.id, params.id),
    batalkan: () => cancelApplication(user.id, params.id),
    sudah_dilamar: () => confirmAssistedSent(user.id, params.id),
    kirim_ulang: () => retryApplication(user.id, params.id),
  };
  const updated =
    input.action === "status"
      ? await setStatusByUser(user.id, params.id, input.status, { note: input.note })
      : await run[input.action]();
  return { id: updated.id, status: updated.status };
});
