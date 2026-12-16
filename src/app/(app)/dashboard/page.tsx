import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ApplicationRow } from "@/components/application/application-row";
import { StatusBadge } from "@/components/application/status-badge";
import { JobListSkeleton, JobRow } from "@/components/job/job-row";
import { SourceCredits } from "@/components/job/source-credits";
import { Banners } from "@/components/layout/banners";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Page, PageHeader } from "@/components/layout/page";
import { PauseButton } from "@/components/layout/pause-button";
import { Button } from "@/components/ui/button";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { requireOnboardedUser } from "@/lib/auth/session";
import { getAutomationState, getStatusCounts, listApplications, listMatches } from "@/lib/queries";

export const metadata: Metadata = { title: "Beranda" };

const SUMMARY = [
  ["menunggu_persetujuan", "tindakan"],
  ["terkirim", "semua"],
  ["diproses", "diproses"],
  ["diterima", "diterima"],
  ["ditolak", "ditolak"],
] as const;

async function Dashboard() {
  const user = await requireOnboardedUser();
  const [matches, applications, counts, automation] = await Promise.all([
    listMatches(user.id, 5),
    listApplications(user.id, "semua", 4),
    getStatusCounts(user.id),
    getAutomationState(user.id, user.timezone),
  ]);
  const firstName = user.name.trim().split(/\s+/)[0];

  return (
    <>
      <LiveRefresh active={matches.length === 0 || applications.some((a) => a.status === "antre" && a.mode !== "terbantu")} max={10} />
      <PageHeader
        title={firstName ? `Halo, ${firstName}` : "Beranda"}
        actions={
          <div className="md:hidden">
            <PauseButton paused={automation.paused} />
          </div>
        }
      >
        {automation.mode === "otomatis" ? "Lamar otomatis penuh." : "Setiap lamaran menunggu persetujuan Anda."} Terkirim hari ini{" "}
        <span className="tabular">
          {automation.sentToday} dari {automation.dailyLimit}
        </span>
        .{" "}
        <Link href="/pengaturan#otomatis" className="link">
          Ubah
        </Link>
      </PageHeader>
      <Banners userId={user.id} />

      <section aria-labelledby="ringkasan" className="mb-8">
        <h2 id="ringkasan" className="sr-only">
          Ringkasan lamaran
        </h2>
        <ul className="panel grid grid-cols-2 overflow-hidden sm:grid-cols-5">
          {SUMMARY.map(([status, tab], i) => (
            <li key={status} className={`border-b sm:border-r sm:border-b-0 sm:last:border-r-0 ${i === 0 ? "col-span-2 sm:col-span-1" : ""} ${i % 2 === 1 ? "border-r" : ""} ${i > 2 ? "border-b-0" : ""}`}>
              <Link href={tab === "semua" ? "/lamaran" : `/lamaran?tab=${tab}`} className="flex h-full min-h-16 flex-row items-center justify-between gap-3 px-4 py-3 -outline-offset-2 hover:bg-hover sm:flex-col sm:items-start sm:justify-center sm:gap-2">
                <StatusBadge status={status} />
                <span className="tabular text-section sm:order-first sm:text-page">{counts[status] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <section aria-labelledby="rekomendasi" className="min-w-0 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 id="rekomendasi" className="text-section">
              Rekomendasi teratas
            </h2>
            <Link href="/lowongan" className="link text-note">
              Lihat semua
            </Link>
          </div>
          {matches.length ? (
            <>
              <ul className="panel overflow-hidden">
                {matches.map((item) => (
                  <JobRow key={item.job.id} item={item} />
                ))}
              </ul>
              <SourceCredits items={matches} />
            </>
          ) : (
            <div className="panel grid justify-items-start gap-4 p-6">
              <p>Belum ada yang cocok. Coba tambah lokasi atau longgarkan range gaji.</p>
              <Button asChild variant="secondary">
                <Link href="/pengaturan#preferensi">Ubah preferensi</Link>
              </Button>
            </div>
          )}
        </section>

        <section aria-labelledby="terbaru" className="min-w-0 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 id="terbaru" className="text-section">
              Lamaran terbaru
            </h2>
            {applications.length > 0 && (
              <Link href="/lamaran" className="link text-note">
                Lihat semua
              </Link>
            )}
          </div>
          {applications.length ? (
            <ul className="panel overflow-hidden">
              {applications.map((row) => (
                <ApplicationRow key={row.id} row={row} timeZone={user.timezone} compact />
              ))}
            </ul>
          ) : (
            <p className="panel p-6">Belum ada lamaran. Tekan Lamar pada lowongan yang cocok.</p>
          )}
        </section>
      </div>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <Loading>
      <Skeleton className="mb-2 h-9 w-48" />
      <Skeleton className="mb-6 w-72" />
      <Skeleton className="mb-8 h-24 rounded-panel" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="panel lg:col-span-7">
          <JobListSkeleton rows={4} />
        </div>
        <div className="panel lg:col-span-5">
          <JobListSkeleton rows={3} />
        </div>
      </div>
    </Loading>
  );
}

export default function DashboardPage() {
  return (
    <Page>
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </Page>
  );
}
