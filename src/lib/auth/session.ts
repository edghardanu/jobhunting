import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { activeConsents } from "../consent";
import { isAdminEmail } from "../env";
import { DEFAULT_TIMEZONE } from "../time";
import { getAuth } from "./auth";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  timezone: string;
  isAdmin: boolean;
  onboardedAt: Date | null;
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const { user } = session;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    timezone: user.timezone ?? DEFAULT_TIMEZONE,
    isAdmin: user.role === "admin" || isAdminEmail(user.email),
    onboardedAt: user.onboardedAt ?? null,
  };
});

export const getConsents = cache((userId: string) => activeConsents(userId));

/** Halaman yang butuh login dan persetujuan pemrosesan data. */
export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect("/masuk");
  const consents = await getConsents(user.id);
  if (!consents.has("pemrosesan_data")) redirect("/persetujuan");
  return user;
}

/** Halaman utama aplikasi: onboarding sudah selesai. */
export async function requireOnboardedUser() {
  const user = await requireUser();
  if (!user.onboardedAt) redirect("/onboarding");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user.isAdmin) redirect("/dashboard");
  return user;
}
