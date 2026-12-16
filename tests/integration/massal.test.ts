import { eq, isNull, lt, or } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { db, schema } from "@/lib/db/client";
import { enqueueMatchAll } from "@/lib/jobs/sync";
import { matchAll } from "@/lib/matching/run";
import { drain, makeJob, makeSource, makeUser, prepareDatabase } from "./helpers";

let source: string;
beforeAll(async () => {
  await prepareDatabase();
  source = await makeSource();
});

describe("pencocokan massal", () => {
  it("mencocokkan setiap pengguna sekali per putaran, dan hanya di kotanya", async () => {
    const nearby = await makeUser({ preferences: { locations: ["Makassar"], workModes: ["onsite"] } });
    const remote = await makeUser({ preferences: { locations: ["Kupang"], workModes: ["remote"] } });
    const inMakassar = await makeJob(source, { company: "PT Pantai Losari", location: "Makassar", workMode: "onsite" });
    const anywhere = await makeJob(source, { company: "PT Dari Mana Saja", location: "Surabaya", workMode: "remote" });
    const since = new Date();
    await enqueueMatchAll();
    await drain();
    const jobIds = async (userId: string) => (await db.query.matches.findMany({ where: eq(schema.matches.userId, userId) })).map((m) => m.jobId);
    expect(await jobIds(nearby)).toEqual([inMakassar]);
    expect(await jobIds(remote)).toEqual([anywhere]);
    const waiting = await db.query.preferences.findMany({ where: or(isNull(schema.preferences.matchedAt), lt(schema.preferences.matchedAt, since)) });
    expect(waiting).toEqual([]);

    const before = await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, nearby) });
    await matchAll(since);
    const after = await db.query.preferences.findFirst({ where: eq(schema.preferences.userId, nearby) });
    expect(after?.matchedAt).toEqual(before?.matchedAt);
  });
});
