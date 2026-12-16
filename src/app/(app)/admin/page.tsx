import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminJobButton } from "@/components/admin/admin-job-form";
import { JobModeration, RetryQueueButton } from "@/components/admin/row-actions";
import { AddFeedButton, SourceControls } from "@/components/admin/source-controls";
import { Page, PageHeader } from "@/components/layout/page";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { Table, Td, Th } from "@/components/ui/table";
import { getMetrics, getOverview, listAdminJobs, listErrors, listModeration, listQueue, listSources } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth/session";
import { labelOf, REPORT_REASONS } from "@/lib/constants/options";
import { env } from "@/lib/env";
import { formatDate, formatDateTime } from "@/lib/format";
import { isScheduled } from "@/lib/jobs/sources";
import { JOB_LABEL, type JobType } from "@/lib/queue/queue";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin" };

const TABS = [
  ["ringkasan", "Ringkasan"],
  ["sumber", "Sumber data"],
  ["lowongan", "Lowongan"],
  ["moderasi", "Moderasi"],
  ["antrean", "Antrean"],
  ["galat", "Galat"],
] as const;
type Tab = (typeof TABS)[number][0];

const TYPE_LABEL = {
  himalayas: "API Himalayas",
  jobicy: "API Jobicy",
  jooble: "API Jooble",
  careerjet: "API Careerjet",
  feed: "Feed perusahaan",
  manual: "Input admin",
  tautan_pengguna: "Tautan pengguna",
  kemitraan: "Kemitraan",
};

const Empty = ({ children }: { children: string }) => <p className="panel p-6">{children}</p>;

async function Overview() {
  const [metrics, o] = await Promise.all([getMetrics(), getOverview()]);
  const counts = [
    ["Pengguna", o.users],
    ["Lowongan aktif", o.jobs],
    ["Lamaran terkirim 24 jam", o.sentToday],
    ["Pekerjaan gagal", o.failedJobs],
    ["Laporan terbuka", o.reports],
    ["Lowongan diblokir", o.blocked],
  ] as const;
  return (
    <div className="grid gap-8">
      <dl className="panel grid grid-cols-2 gap-px overflow-hidden bg-border sm:grid-cols-3 lg:grid-cols-6">
        {counts.map(([label, value]) => (
          <div key={label} className="bg-surface px-4 py-3">
            <dt className="text-note text-muted">{label}</dt>
            <dd className="tabular text-section">{value.toLocaleString("id-ID")}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h2 className="mb-3 text-section">Target rilis, 90 hari terakhir</h2>
        <Table label="Metrik produk">
          <thead>
            <tr>
              <Th>Metrik</Th>
              <Th>Sekarang</Th>
              <Th>Target</Th>
              <Th>Keadaan</Th>
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.label}>
                <Td>{m.label}</Td>
                <Td className="tabular font-semibold">{m.value ?? "Belum ada data"}</Td>
                <Td className="tabular">{m.target}</Td>
                <Td className={cn(m.value === null ? "text-muted" : m.ok ? "text-success" : "text-danger")}>{m.value === null ? "Menunggu data" : m.ok ? "Tercapai" : "Belum tercapai"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </section>
    </div>
  );
}

async function Sources() {
  const rows = await listSources();
  const missingKey = (type: string) => (type === "jooble" && !env.JOOBLE_API_KEY ? "JOOBLE_API_KEY belum diisi" : type === "careerjet" && !env.CAREERJET_API_KEY ? "CAREERJET_API_KEY belum diisi" : null);
  return (
    <>
      <div className="mb-4 flex justify-end">
        <AddFeedButton />
      </div>
      <Table label="Sumber data">
        <thead>
          <tr>
            <Th>Sumber</Th>
            <Th>Catatan izin</Th>
            <Th className="text-right">Aktif</Th>
            <Th>Penarikan terakhir</Th>
            <Th className="text-right">Aksi</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ source: s, active }) => (
            <tr key={s.id}>
              <Td>
                <span className="font-semibold">{s.name}</span>
                <span className="block text-muted">{TYPE_LABEL[s.type]}</span>
              </Td>
              <Td className="max-w-72 break-words">{s.permissionRef || <span className="text-danger">Belum ada</span>}</Td>
              <Td className="tabular text-right">{active}</Td>
              <Td className="max-w-64">
                {s.lastSyncAt ? <span className="tabular">{formatDateTime(s.lastSyncAt)}</span> : <span className="text-muted">{isScheduled(s.type) ? "Belum pernah" : "Tidak dijadwalkan"}</span>}
                {(s.lastError || (s.isEnabled && missingKey(s.type))) && <span className="block text-danger">{s.lastError ?? missingKey(s.type)}</span>}
              </Td>
              <Td>
                <SourceControls
                  source={{ id: s.id, name: s.name, permissionRef: s.permissionRef ?? "", isEnabled: s.isEnabled, syncIntervalMinutes: s.syncIntervalMinutes, canSync: isScheduled(s.type), locked: s.type === "kemitraan" }}
                />
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

async function Jobs() {
  const rows = await listAdminJobs();
  const now = new Date();
  return (
    <>
      <div className="mb-4 flex justify-end">
        <AdminJobButton />
      </div>
      {rows.length ? (
        <Table label="Lowongan input admin">
          <thead>
            <tr>
              <Th>Lowongan</Th>
              <Th>Cara lamar</Th>
              <Th className="text-right">Lamaran</Th>
              <Th>Berlaku sampai</Th>
              <Th className="text-right">Aksi</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ job, applications }) => {
              const closed = Boolean(job.closedAt) || job.expiresAt <= now;
              return (
                <tr key={job.id}>
                  <Td>
                    <span className="font-semibold">{job.title}</span>
                    <span className="block text-muted">{job.company}</span>
                  </Td>
                  <Td className="break-all">{job.applyMethod === "email" ? job.applyTarget : "Situs asal"}</Td>
                  <Td className="tabular text-right">{applications}</Td>
                  <Td className="tabular">{closed ? "Ditutup" : formatDate(job.expiresAt)}</Td>
                  <Td>{!closed && <JobModeration jobId={job.id} actions={["tutup"]} />}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      ) : (
        <Empty>Belum ada lowongan yang dimasukkan admin.</Empty>
      )}
    </>
  );
}

async function Moderation() {
  const rows = await listModeration();
  if (!rows.length) return <Empty>Tidak ada lowongan yang perlu ditinjau.</Empty>;
  return (
    <Table label="Moderasi lowongan">
      <thead>
        <tr>
          <Th>Lowongan</Th>
          <Th>Alasan</Th>
          <Th>Laporan pengguna</Th>
          <Th>Keadaan</Th>
          <Th className="text-right">Aksi</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ job, sourceName, reports }) => {
          const blocked = job.moderation === "diblokir";
          return (
            <tr key={job.id}>
              <Td className="max-w-64">
                <span className="font-semibold">{job.title}</span>
                <span className="block text-muted">
                  {job.company}, {sourceName}
                </span>
                <details className="mt-1">
                  <summary className="link w-fit">Baca deskripsi</summary>
                  <p className="mt-1 max-h-60 overflow-y-auto font-normal whitespace-pre-line">{job.description}</p>
                </details>
              </Td>
              <Td className="max-w-56">{job.fraudReasons.join(", ") || "Tidak ada"}</Td>
              <Td className="max-w-64">
                {reports.length ? (
                  <ul>
                    {reports.map((r) => (
                      <li key={r.id}>
                        {labelOf(REPORT_REASONS as readonly { id: string; label: string }[], r.reason)}
                        {r.note && <span className="text-muted">: {r.note}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  "Tidak ada"
                )}
              </Td>
              <Td className={blocked ? "text-danger" : "text-progress"}>{blocked ? "Diblokir" : "Masih tayang"}</Td>
              <Td>
                <JobModeration jobId={job.id} actions={blocked ? ["buka"] : ["blokir", "abaikan_laporan"]} />
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

async function Queue() {
  const rows = await listQueue();
  if (!rows.length) return <Empty>Antrean kosong. Semua pekerjaan sudah selesai.</Empty>;
  const label = { antre: "Menunggu", berjalan: "Berjalan", gagal: "Gagal", selesai: "Selesai" };
  return (
    <Table label="Antrean pekerjaan">
      <thead>
        <tr>
          <Th>Pekerjaan</Th>
          <Th>Keadaan</Th>
          <Th className="text-right">Percobaan</Th>
          <Th>Dijalankan</Th>
          <Th>Galat terakhir</Th>
          <Th className="text-right">Aksi</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((q) => (
          <tr key={q.id}>
            <Td className="font-semibold">{JOB_LABEL[q.type as JobType] ?? q.type}</Td>
            <Td className={q.state === "gagal" ? "text-danger" : ""}>{label[q.state]}</Td>
            <Td className="tabular text-right">
              {q.attempts} dari {q.maxAttempts}
            </Td>
            <Td className="tabular whitespace-nowrap">{formatDateTime(q.runAt)}</Td>
            <Td className="max-w-80 break-words">{q.lastError ?? ""}</Td>
            <Td className="text-right">{q.state === "gagal" && <RetryQueueButton id={q.id} />}</Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

async function Errors() {
  const rows = await listErrors();
  if (!rows.length) return <Empty>Belum ada galat tercatat.</Empty>;
  return (
    <Table label="Galat terbaru">
      <thead>
        <tr>
          <Th>Waktu</Th>
          <Th>Bagian</Th>
          <Th>Pesan</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((e) => (
          <tr key={e.id}>
            <Td className="tabular whitespace-nowrap">{formatDateTime(e.createdAt)}</Td>
            <Td className="whitespace-nowrap">{e.scope}</Td>
            <Td className="max-w-xl break-words">
              {e.message}
              {e.detail && <span className="block text-muted">{e.detail.slice(0, 300)}</span>}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

const CONTENT: Record<Tab, () => Promise<React.ReactNode>> = {
  ringkasan: Overview,
  sumber: Sources,
  lowongan: Jobs,
  moderasi: Moderation,
  antrean: Queue,
  galat: Errors,
};

async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  await requireAdmin();
  const { tab: requested } = await searchParams;
  const tab: Tab = TABS.find(([id]) => id === requested)?.[0] ?? "ringkasan";
  const Content = CONTENT[tab];
  return (
    <>
      <nav aria-label="Bagian admin" className="mb-6 overflow-x-auto border-b">
        <ul className="flex min-w-max gap-1">
          {TABS.map(([id, label]) => (
            <li key={id}>
              <Link
                href={`/admin?tab=${id}`}
                aria-current={id === tab ? "page" : undefined}
                className={cn("-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-note font-semibold -outline-offset-2", id === tab ? "border-primary text-primary" : "border-transparent text-muted hover:text-text")}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Content />
    </>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Page>
      <PageHeader title="Admin" />
      <Suspense
        fallback={
          <Loading className="grid gap-6">
            <Skeleton className="h-11 w-full max-w-lg" />
            <Skeleton className="h-72 rounded-panel" />
          </Loading>
        }
      >
        <Admin searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}
