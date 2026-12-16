import type { Metadata } from "next";
import { Suspense } from "react";
import { JobLinkForm } from "@/components/job/job-link-form";
import { BackLink } from "@/components/layout/back-link";
import { Page, PageHeader } from "@/components/layout/page";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { requireOnboardedUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Tambah lowongan" };

async function Form({ searchParams }: { searchParams: Promise<{ url?: string | string[] }> }) {
  await requireOnboardedUser();
  const { url } = await searchParams;
  return <JobLinkForm url={typeof url === "string" && /^https?:\/\//.test(url) ? url : ""} />;
}

export default function AddJobPage({ searchParams }: PageProps<"/lowongan/tambah">) {
  return (
    <Page className="max-w-3xl pt-2 md:pt-6">
      <BackLink href="/lowongan">Semua lowongan</BackLink>
      <PageHeader title="Tambah lowongan dari tautan">
        Menemukan lowongan di situs lain? Tempel isinya di sini. Kami hitung kecocokannya dan siapkan lamarannya, dan hanya Anda yang bisa melihatnya.
      </PageHeader>
      <div className="panel p-4 md:p-6">
        <Suspense
          fallback={
            <Loading className="grid gap-4">
              <Skeleton className="h-11" />
              <Skeleton className="h-11" />
              <Skeleton className="h-48" />
            </Loading>
          }
        >
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </Page>
  );
}
