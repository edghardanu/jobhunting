import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ConsentForm } from "@/components/auth-forms";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { getConsents, getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Persetujuan data" };

async function Consent() {
  const user = await getSessionUser();
  if (!user) redirect("/masuk");
  if ((await getConsents(user.id)).has("pemrosesan_data")) redirect(user.onboardedAt ? "/dashboard" : "/onboarding");
  return <ConsentForm />;
}

export default function ConsentPage() {
  return (
    <div className="pt-4">
      <h1 className="text-page">Sebelum mulai, setujui pemakaian data Anda</h1>
      <p className="mt-2 mb-6 text-muted">Kami hanya memproses CV Anda setelah Anda mengizinkannya.</p>
      <Suspense
        fallback={
          <Loading className="grid gap-4">
            <Skeleton className="h-56 rounded-panel" />
            <Skeleton className="h-12 w-48" />
          </Loading>
        }
      >
        <Consent />
      </Suspense>
    </div>
  );
}
