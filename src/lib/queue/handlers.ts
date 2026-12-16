import { sendApplication } from "../applications/send";
import { ensureLetter } from "../applications/service";
import { parseResume } from "../cv/resumes";
import { processReply } from "../email/inbound";
import { syncSource } from "../jobs/sync";
import { matchAll, matchUser } from "../matching/run";
import { deliverNotification } from "../notifications/deliver";
import { storage } from "../storage";
import { maintain } from "./maintain";
import type { JobPayloads, JobType } from "./queue";

type Info = { attempt: number; isLast: boolean };

export const handlers: { [T in JobType]: (payload: JobPayloads[T], info: Info) => Promise<void> } = {
  baca_cv: ({ resumeId }, { isLast }) => parseResume(resumeId, isLast),
  sinkron_sumber: ({ sourceId }) => syncSource(sourceId),
  cocokkan: async ({ userId }) => void (await matchUser(userId)),
  kirim_lamaran: ({ applicationId }, { isLast }) => sendApplication(applicationId, isLast),
  siapkan_lamaran: async ({ applicationId }) => void (await ensureLetter(applicationId)),
  kirim_notifikasi: ({ notificationId }, { isLast }) => deliverNotification(notificationId, isLast),
  proses_balasan: ({ inboundId }) => processReply(inboundId),
  hapus_berkas: ({ key }) => storage().remove(key),
  cocokkan_semua: ({ since }) => matchAll(new Date(Number(since))),
  perawatan: () => maintain(),
};
