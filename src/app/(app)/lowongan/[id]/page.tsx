import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JobDetailSkeleton } from "@/components/job/job-detail";
import { JobPage } from "@/components/job/job-page";
import { BackLink } from "@/components/layout/back-link";
import { Page } from "@/components/layout/page";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getJobForUser } from "@/lib/queries";

export const metadata: Metadata = { title: "Detail lowongan" };

async function Job({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const detail = await getJobForUser(user.id, (await params).id);
  if (!detail) notFound();
  return <JobPage {...detail} />;
}

export default function JobDetailPage({ params }: PageProps<"/lowongan/[id]">) {
  return (
    <Page className="max-w-3xl pt-2 pb-0 md:py-6">
      <BackLink href="/lowongan">Semua lowongan</BackLink>
      <Suspense fallback={<JobDetailSkeleton />}>
        <Job params={params} />
      </Suspense>
    </Page>
  );
}
