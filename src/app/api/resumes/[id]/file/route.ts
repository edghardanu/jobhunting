import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/lib/db/client";
import { notFound } from "@/lib/errors";
import { userRoute } from "@/lib/http";
import { storage } from "@/lib/storage";

/** Mengarahkan ke URL bertanda tangan yang hanya berlaku dua menit. */
export const GET = userRoute({}, async ({ req, user, params }) => {
  const resume = await db.query.resumes.findFirst({
    where: and(eq(schema.resumes.id, params.id), eq(schema.resumes.userId, user.id)),
  });
  if (!resume) throw notFound("CV");
  const url = await storage().createDownloadUrl(resume.storageKey, resume.fileName);
  return NextResponse.redirect(new URL(url, req.nextUrl.origin), { headers: { "Cache-Control": "no-store" } });
});
