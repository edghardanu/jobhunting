import { and, eq, isNull } from "drizzle-orm";
import { db, schema } from "./db/client";
import { createId } from "./ids";
import { CONSENT_VERSION } from "./constants/options";

export type ConsentType = (typeof schema.consents.$inferSelect)["type"];

export async function activeConsents(userId: string): Promise<Set<ConsentType>> {
  const rows = await db
    .select({ type: schema.consents.type })
    .from(schema.consents)
    .where(
      and(
        eq(schema.consents.userId, userId),
        eq(schema.consents.version, CONSENT_VERSION),
        isNull(schema.consents.revokedAt),
      ),
    );
  return new Set(rows.map((r) => r.type));
}

export async function setConsent(userId: string, type: ConsentType, granted: boolean) {
  const active = await activeConsents(userId);
  if (granted && !active.has(type)) {
    await db.insert(schema.consents).values({ id: createId(), userId, type, version: CONSENT_VERSION });
  }
  if (!granted) {
    await db
      .update(schema.consents)
      .set({ revokedAt: new Date() })
      .where(
        and(eq(schema.consents.userId, userId), eq(schema.consents.type, type), isNull(schema.consents.revokedAt)),
      );
  }
}
