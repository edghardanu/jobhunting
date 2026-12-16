import { z } from "zod";
import { setConsent } from "@/lib/consent";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db/client";
import { readJson, userRoute } from "@/lib/http";

const body = z.object({ type: z.enum(["pemrosesan_data", "pemrosesan_ai", "lamar_otomatis"]), granted: z.boolean() });

export const POST = userRoute({ skipConsent: true }, async ({ req, user }) => {
  const { type, granted } = await readJson(req, body);
  await setConsent(user.id, type, granted);
  if (type === "lamar_otomatis" && !granted) {
    await db.update(schema.preferences).set({ applyMode: "tinjau" }).where(eq(schema.preferences.userId, user.id));
  }
});
