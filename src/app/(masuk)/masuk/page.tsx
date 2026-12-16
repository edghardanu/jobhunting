import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth-forms";
import { Notice } from "@/components/ui/notice";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { getSessionUser } from "@/lib/auth/session";
import { features, localMode } from "@/lib/env";

export const metadata: Metadata = { title: "Masuk" };

async function SignIn({ searchParams }: { searchParams: Promise<{ cv?: string; error?: string }> }) {
  if (await getSessionUser()) redirect("/dashboard");
  const { cv, error } = await searchParams;
  return (
    <>
      {error && (
        <Notice tone="danger" className="mb-6" title="Tautan tidak bisa dipakai">
          Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru di bawah.
        </Notice>
      )}
      <SignInForm google={features.google} localOutbox={localMode && !features.email} pendingCv={cv === "1"} />
    </>
  );
}

export default function SignInPage({ searchParams }: PageProps<"/masuk">) {
  return (
    <div className="max-w-md pt-4">
      <Suspense
        fallback={
          <Loading className="grid gap-4">
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-11" />
            <Skeleton className="h-12" />
          </Loading>
        }
      >
        <SignIn searchParams={searchParams as Promise<{ cv?: string; error?: string }>} />
      </Suspense>
    </div>
  );
}
