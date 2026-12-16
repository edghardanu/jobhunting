import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApplicationRow } from "@/components/application/application-row";
import { JobListSkeleton } from "@/components/job/job-row";
import { Banners } from "@/components/layout/banners";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Page, PageHeader } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { requireOnboardedUser } from "@/lib/auth/session";
import { STATUS_TABS, type StatusTab } from "@/lib/constants/status";
import { countTabs, listApplications } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lamaran" };

const EMPTY: Record<Exclude<StatusTab, "semua">, string> = {
  tindakan: "Tidak ada yang perlu Anda tindak lanjuti.",
  diproses: "Belum ada lamaran yang diproses perusahaan.",
  diterima: "Belum ada lamaran yang diterima.",
  ditolak: "Tidak ada lamaran yang ditolak.",
};

async function Applications({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const user = await requireOnboardedUser();
  const { tab: requested } = await searchParams;
  const tab = STATUS_TABS.find((t) => t.id === requested)?.id ?? "semua";
  const [rows, counts] = await Promise.all([listApplications(user.id, tab), countTabs(user.id)]);

  return (
    <>
      <LiveRefresh active={rows.some((r) => r.status === "antre" && r.mode !== "terbantu")} />
      <Banners userId={user.id} hidePending={tab === "tindakan"} />
      <nav aria-label="Saring lamaran" className="mb-4 overflow-x-auto border-b">
        <ul className="flex min-w-max gap-1">
          {STATUS_TABS.map((t) => {
            const active = t.id === tab;
            return (
              <li key={t.id}>
                <Link
                  href={t.id === "semua" ? "/lamaran" : `/lamaran?tab=${t.id}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-note font-semibold -outline-offset-2 transition-colors duration-150",
                    active ? "border-primary text-primary" : "border-transparent text-muted hover:text-text",
                  )}
                >
                  {t.label}
                  <span className="tabular text-tiny text-muted">{counts[t.id]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {rows.length ? (
        <ul className="panel overflow-hidden">
          {rows.map((row) => (
            <ApplicationRow key={row.id} row={row} timeZone={user.timezone} />
          ))}
        </ul>
      ) : (
        <div className="panel grid justify-items-start gap-4 p-6">
          <p>{tab === "semua" ? "Belum ada lamaran." : EMPTY[tab]}</p>
          {tab === "semua" && (
            <Button asChild>
              <Link href="/lowongan">Lihat lowongan</Link>
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export default function ApplicationsPage({ searchParams }: PageProps<"/lamaran">) {
  return (
    <Page>
      <PageHeader title="Lamaran" />
      <Suspense
        fallback={
          <Loading>
            <Skeleton className="mb-4 h-11 w-96 max-w-full" />
            <div className="panel">
              <JobListSkeleton />
            </div>
          </Loading>
        }
      >
        <Applications searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}
