import { db, schema } from "@/lib/db/client";
import { readJson, userRoute } from "@/lib/http";
import { createId } from "@/lib/ids";
import { enqueue } from "@/lib/queue/queue";
import { newFeedSchema } from "@/lib/validation";

/** Menambah feed perusahaan yang sudah memberi izin. */
export const POST = userRoute({ admin: true }, async ({ req }) => {
  const { name, permissionRef, format, target, company } = await readJson(req, newFeedSchema);
  const id = createId();
  await db.insert(schema.jobSources).values({
    id,
    name,
    type: "feed",
    permissionRef,
    isEnabled: true,
    config: { format, company: company || name, ...(format === "json" ? { url: target } : { board: target }) },
  });
  await enqueue("sinkron_sumber", { sourceId: id });
  return { id };
});
