import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JobExplorer, JobExplorerSkeleton } from "@/components/job/job-explorer";
import { RefreshJobsButton } from "@/components/job/refresh-jobs-button";
import { SourceCredits } from "@/components/job/source-credits";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { requireOnboardedUser } from "@/lib/auth/session";
import { listMatches } from "@/lib/queries";

export const metadata: Metadata = { title: "Lowongan" };

async function Matches() {
  const user = await requireOnboardedUser();
  const matches = await listMatches(user.id);
  if (matches.length) {
    return (
      <>
        <JobExplorer items={matches} />
        <SourceCredits items={matches} />
      </>
    );
  }
  return (
    <div className="panel grid justify-items-start gap-4 p-6">
      <p>Belum ada yang cocok. Coba tambah lokasi atau longgarkan range gaji.</p>
      <Button asChild>
        <Link href="/pengaturan#preferensi">Ubah preferensi</Link>
      </Button>
    </div>
  );
}

export default function JobsPage() {
  return (
    <Page>
      <PageHeader
        title="Lowongan"
        actions={
          <>
            <Button asChild variant="ghost">
              <Link href="/lowongan/tambah">
                <Plus aria-hidden />
                Tambah dari tautan
              </Link>
            </Button>
            <RefreshJobsButton />
          </>
        }
      />
      <Suspense fallback={<JobExplorerSkeleton />}>
        <Matches />
      </Suspense>
    </Page>
  );
}
