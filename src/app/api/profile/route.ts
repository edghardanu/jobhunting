import { eq } from "drizzle-orm";
import { uniqueSkills } from "@/lib/constants/skills";
import { highestEducation, totalExperienceYears } from "@/lib/cv/derive";
import { db, schema } from "@/lib/db/client";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { enqueue } from "@/lib/queue/queue";
import { profileDraftSchema, profileSchema } from "@/lib/validation";

export const GET = userRoute({}, async ({ user }) => {
  const profile = await db.query.profiles.findFirst({
    where: eq(schema.profiles.userId, user.id),
    columns: { embedding: false, embeddingModel: false },
  });
  return { profile: profile ?? null };
});

/** ?draf=1 menyimpan sementara. Tanpa itu, pengguna mengonfirmasi datanya (F-15). */
export const PATCH = userRoute({ perMinute: 60 }, async ({ req, user }) => {
  const draft = req.nextUrl.searchParams.get("draf") === "1";
  const input = await readJson(req, draft ? profileDraftSchema : profileSchema);
  const values = {
    ...input,
    skills: uniqueSkills(input.skills),
    experienceYears: totalExperienceYears(input.experiences, new Date()),
    educationLevel: highestEducation(input.educations),
    embedding: null,
    embeddingModel: null,
    updatedAt: new Date(),
    ...(draft ? {} : { confirmedAt: new Date() }),
  };
  await db
    .insert(schema.profiles)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: schema.profiles.userId, set: values });
  if (!draft) {
    if (!user.name) await db.update(schema.users).set({ name: input.fullName }).where(eq(schema.users.id, user.id));
    await enqueue("cocokkan", { userId: user.id }, { dedupeKey: `cocokkan:${user.id}:${createId()}` });
  }
  return { experienceYears: values.experienceYears, educationLevel: values.educationLevel };
});
