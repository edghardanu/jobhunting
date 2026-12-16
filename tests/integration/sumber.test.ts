import { eq } from "drizzle-orm";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { db, schema } from "@/lib/db/client";
import { createId } from "@/lib/ids";
import { syncSource, upsertJobs } from "@/lib/jobs/sync";
import type { RawJob } from "@/lib/jobs/types";
import { maintain } from "@/lib/queue/maintain";
import { DAY } from "@/lib/time";
import { drain, makeUser, prepareDatabase } from "./helpers";

beforeAll(async () => {
  await prepareDatabase();
  await db.insert(schema.jobSources).values([
    { id: "jobicy", name: "Jobicy", type: "jobicy", permissionRef: "uji", isEnabled: true },
    { id: "himalayas", name: "Himalayas", type: "himalayas", permissionRef: "uji", isEnabled: true },
  ]);
});
afterEach(() => vi.unstubAllGlobals());

const jobOf = (externalId: string) => db.query.jobs.findFirst({ where: eq(schema.jobs.externalId, externalId) });

describe("Jobicy", () => {
  const listing = (...ids: number[]) =>
    vi.stubGlobal("fetch", async () =>
      Response.json({
        jobs: ids.map((id) => ({
          id,
          url: `https://jobicy.com/jobs/${id}`,
          jobTitle: `Frontend Developer ${id}`,
          companyName: `Contoh Remote ${id}`,
          jobGeo: "Anywhere",
          jobDescription: "React and TypeScript. Email us at hr@contoh.example",
          pubDate: new Date().toISOString(),
          expiryDate: new Date(Date.now() + 30 * DAY).toISOString(),
        })),
      }),
    );

  it("mengakhiri lowongan yang hilang dan memulihkan yang muncul lagi, tanpa membuka yang ditutup admin", async () => {
    listing(1, 2, 3);
    await syncSource("jobicy");
    await db.update(schema.jobs).set({ closedAt: new Date() }).where(eq(schema.jobs.externalId, "3"));
    listing(1, 3);
    await syncSource("jobicy");
    expect((await jobOf("1"))!.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect((await jobOf("2"))!.expiresAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect((await jobOf("3"))!.closedAt).not.toBeNull();
    listing(1, 2, 3);
    await syncSource("jobicy");
    expect((await jobOf("2"))!.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it("tidak mengakhiri apa pun bila daftarnya kosong atau gagal", async () => {
    listing();
    await syncSource("jobicy");
    expect((await jobOf("1"))!.expiresAt.getTime()).toBeGreaterThan(Date.now());
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    await expect(syncSource("jobicy")).rejects.toThrow();
    expect((await jobOf("1"))!.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect((await db.query.jobSources.findFirst({ where: eq(schema.jobSources.id, "jobicy") }))!.lastError).toContain("500");
  });
});

describe("pembersihan lowongan kedaluwarsa", () => {
  it("menghapus yang tidak pernah dilamar dan menyimpan yang menjadi riwayat", async () => {
    const userId = await makeUser({ preferences: { workModes: ["remote"] } });
    const raw = (externalId: string): RawJob => ({
      externalId,
      title: "Frontend Developer",
      company: `PT ${externalId}`,
      location: "Seluruh dunia",
      workMode: "remote",
      description: "React, TypeScript",
      url: `https://himalayas.app/jobs/${externalId}`,
      applyOnSite: true,
      postedAt: new Date(),
      expiresAt: new Date(Date.now() + DAY),
    });
    const [unused, applied, open] = await upsertJobs("himalayas", [raw("lewat"), raw("dilamar"), { ...raw("masih"), expiresAt: new Date(Date.now() + 9 * DAY) }]);
    await db.insert(schema.matches).values({ id: createId(), userId, jobId: unused, score: 70, reasons: { components: [], matchedSkills: [], missingSkills: [], highlights: [] } });
    await db.insert(schema.applications).values({ id: createId(), code: "UJI234", replyAlias: createId(), userId, jobId: applied, mode: "terbantu", status: "terkirim", approvedBy: "pengguna" });
    await maintain(new Date(Date.now() + 2 * DAY));
    await drain();
    const left = (await db.query.jobs.findMany({ where: eq(schema.jobs.sourceId, "himalayas") })).map((j) => j.id);
    expect(left.sort()).toEqual([applied, open].sort());
    expect(await db.query.matches.findMany({ where: eq(schema.matches.jobId, unused) })).toEqual([]);
  });
});
