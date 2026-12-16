import { and, eq, lt } from "drizzle-orm";
import { remindSilentApplications } from "../applications/send";
import { discardAbandonedUploads } from "../cv/resumes";
import { db, schema } from "../db/client";
import { removeExpiredJobs } from "../jobs/sync";
import { DAY, HOUR } from "../time";

/** Tugas tiap jam: pengingat 14 hari dan pembersihan data operasional yang sudah lewat. */
export async function maintain(now = new Date()) {
  await remindSilentApplications(now);
  await discardAbandonedUploads(now);
  await removeExpiredJobs(now);
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const q = schema.queueJobs;
  await db.delete(q).where(and(eq(q.state, "selesai"), lt(q.finishedAt, ago(7 * DAY))));
  await db.delete(schema.errorLogs).where(lt(schema.errorLogs.createdAt, ago(30 * DAY)));
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.resetAt, ago(HOUR)));
  await db.delete(schema.verifications).where(lt(schema.verifications.expiresAt, ago(DAY)));
  await db.delete(schema.telegramLinkTokens).where(lt(schema.telegramLinkTokens.expiresAt, ago(DAY)));
}
