import { z } from "zod";
import { createApplication } from "@/lib/applications/service";
import { STATUS_TABS, type StatusTab } from "@/lib/constants/status";
import { readJson, userRoute } from "@/lib/http";
import { listApplications } from "@/lib/queries";

export const GET = userRoute({}, async ({ req, user }) => {
  const tab = req.nextUrl.searchParams.get("tab");
  const valid = STATUS_TABS.some((t) => t.id === tab) ? (tab as StatusTab) : "semua";
  return { applications: await listApplications(user.id, valid) };
});

/** Menyetujui lamaran. Dengan review: true, lamaran hanya disiapkan dan belum disetujui. */
export const POST = userRoute({}, async ({ req, user }) => {
  const { jobId, review } = await readJson(req, z.object({ jobId: z.string().max(40), review: z.boolean().default(false) }));
  const { application, isNew } = await createApplication({
    userId: user.id,
    jobId,
    approvedBy: review ? null : "pengguna",
    shownInTelegram: false,
  });
  return { id: application.id, mode: application.mode, status: application.status, isNew };
});
