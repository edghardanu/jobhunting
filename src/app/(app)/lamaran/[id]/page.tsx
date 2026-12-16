import { ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ApplicationActions } from "@/components/application/application-actions";
import { LetterPanel } from "@/components/application/letter-panel";
import { StatusBadge } from "@/components/application/status-badge";
import { ReplyQuestion, StatusUpdate } from "@/components/application/status-update";
import { Timeline } from "@/components/application/timeline";
import { ApplyModeBadge } from "@/components/job/apply-mode-badge";
import { BackLink } from "@/components/layout/back-link";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Notice } from "@/components/ui/notice";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { isLetterEditable } from "@/lib/applications/service";
import { requireOnboardedUser } from "@/lib/auth/session";
import { APPLY_MODE } from "@/lib/constants/status";
import { formatDateTime } from "@/lib/format";
import { placeLine } from "@/lib/job-text";
import { getApplicationForUser, getShellState, type ApplicationDetail } from "@/lib/queries";

export const metadata: Metadata = { title: "Detail lamaran" };

const Panel = ({ title, id, children }: { title: string; id?: string; children: ReactNode }) => (
  <section id={id} className="panel p-4 md:p-6">
    <h2 className="mb-4 text-section">{title}</h2>
    {children}
  </section>
);

/** Langkah berikutnya menurut status, satu aksi utama per keadaan. */
function NextStep({ detail, paused }: { detail: ApplicationDetail; paused: boolean }) {
  const { application: a, job, question } = detail;
  const actions = <ApplicationActions id={a.id} status={a.status} mode={a.mode} />;
  if (question) {
    return (
      <Panel title="Apa status lamaran ini sekarang?">
        <div className="grid gap-4">
          <p>{question.detail}</p>
          {question.meta?.schedule && <p className="text-note">Jadwal: {question.meta.schedule}</p>}
          <ReplyQuestion eventId={question.id} status={a.status} suggested={question.meta?.suggestedStatus} />
        </div>
      </Panel>
    );
  }
  if (a.status === "menunggu_persetujuan") {
    return (
      <Panel title="Tinjau lalu putuskan">
        <div className="grid gap-4">
          <p>
            {APPLY_MODE[a.mode].explain} {a.mode !== "terbantu" && "Tidak ada yang dikirim sebelum Anda menekan Lamar."}
          </p>
          {actions}
        </div>
      </Panel>
    );
  }
  if (a.status === "antre" && a.mode === "terbantu") {
    return (
      <Panel title="Tinggal Anda kirim">
        <ol className="grid gap-4">
          {[
            <div key="1" className="grid justify-items-start gap-2">
              <p>Buka lowongan di situs asal dan mulai melamar.</p>
              {job.url && (
                <Button asChild variant="secondary">
                  <a href={job.url} target="_blank" rel="noopener noreferrer nofollow">
                    Buka situs asal
                    <ExternalLink aria-hidden />
                  </a>
                </Button>
              )}
            </div>,
            <p key="2">Tempel surat dan jawaban yang sudah kami siapkan di halaman ini, lalu kirim di sana.</p>,
            <div key="3" className="grid justify-items-start gap-2">
              <p>Setelah terkirim, kabari kami. Statusnya tidak berubah sebelum Anda menekan tombol ini.</p>
              {actions}
            </div>,
          ].map((step, i) => (
            <li key={i} className="grid grid-cols-[1.75rem_1fr] gap-3">
              <span aria-hidden className="tabular inline-flex size-7 items-center justify-center rounded-full bg-info-bg text-note font-bold text-info">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </Panel>
    );
  }
  if (a.status === "antre") {
    return (
      <Panel title={paused ? "Pengiriman dijeda" : "Sedang dikirim"}>
        <div className="grid gap-4">
          <p>
            {paused
              ? "Lamaran ini tidak dikirim sampai Anda menekan Lanjutkan."
              : "Biasanya kurang dari satu menit. Bila batas harian sudah tercapai, lamaran dikirim besok pagi."}
          </p>
          {actions}
        </div>
      </Panel>
    );
  }
  if (a.status === "gagal") {
    return (
      <Notice tone="danger" title={a.mode === "api" ? "Lamaran tidak terkirim." : "Email tidak terkirim."} action={actions}>
        Sudah kami coba beberapa kali. Lamaran ini belum sampai ke perusahaan.
      </Notice>
    );
  }
  if (a.status === "terkirim" || a.status === "diproses") {
    return (
      <Panel title="Ada kabar di luar sistem?">
        <div className="grid gap-4">
          <p>
            {a.mode === "terbantu"
              ? "Lamaran ini Anda kirim di situs asal, jadi kabarnya kami catat dari Anda."
              : "Balasan ke email lamaran ini tercatat otomatis. Bila perusahaan menghubungi lewat telepon atau pesan, perbarui di sini."}
          </p>
          <StatusUpdate id={a.id} status={a.status} />
        </div>
      </Panel>
    );
  }
  return null;
}

async function Application({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const detail = await getApplicationForUser(user.id, (await params).id);
  if (!detail) notFound();
  const { paused } = await getShellState(user.id);
  const { application: a, job, resume, events, emails } = detail;
  const sent = Boolean(a.sentAt);
  const preparing = a.status === "antre" && (a.mode !== "terbantu" ? !paused : !a.coverLetter);

  return (
    <>
      <LiveRefresh active={preparing} />
      <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-page">{job.title}</h1>
          <p className="text-body text-muted">
            {job.company}, {placeLine(job)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            <ApplyModeBadge mode={a.mode} />
            <Link href={`/lowongan/${job.id}`} className="link text-note">
              Lihat lowongan
            </Link>
          </div>
        </div>
        <div className="flex items-center gap-3 md:justify-end">
          <StatusBadge status={a.status} mode={a.mode} />
          <span className="tabular text-note text-muted">Kode {a.code}</span>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-12">
        <div className="grid min-w-0 gap-6 lg:col-span-5 lg:order-2">
          <NextStep detail={detail} paused={paused} />
          <Panel title="Jalur lamaran">
            <Timeline
              events={events}
              status={a.status}
              mode={a.mode}
              timeZone={user.timezone}
              letterAction={
                <a href="#surat" className="link text-note">
                  Lihat surat
                </a>
              }
            />
          </Panel>
        </div>

        <div className="grid min-w-0 gap-6 lg:col-span-7">
          <Panel title={sent ? "Salinan surat" : "Surat lamaran"} id="surat">
            {sent && a.mode !== "terbantu" && (
              <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-control bg-neutral-bg px-4 py-3 text-note">
                {[
                  ["Kepada", a.sentTo],
                  ["Subjek", a.sentSubject],
                  ["Dikirim", a.sentAt && formatDateTime(a.sentAt, user.timezone)],
                  ["Lampiran", a.sentResumeName],
                ].map(([label, value]) =>
                  value ? (
                    <div key={label} className="contents">
                      <dt className="text-muted">{label}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
            )}
            <LetterPanel
              key={a.coverLetter ? "ada" : "belum"}
              id={a.id}
              letter={a.sentBody ?? a.coverLetter}
              by={a.coverLetterBy}
              editable={isLetterEditable(a)}
              autoCreate={a.status === "menunggu_persetujuan"}
            />
            {resume && (
              <a href={`/api/resumes/${resume.id}/file`} target="_blank" rel="noopener" className="link mt-4 inline-flex items-center gap-2 text-note">
                <FileText aria-hidden className="size-4" />
                {sent ? "CV yang dikirim" : "CV yang dipakai"}: {resume.fileName}
              </a>
            )}
          </Panel>

          {a.mode === "terbantu" && a.answers.length > 0 && (
            <Panel title="Jawaban siap salin">
              <dl className="-my-2 divide-y divide-border">
                {a.answers.map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <dt className="text-note text-muted">{label}</dt>
                      <dd className="break-words">{value}</dd>
                    </div>
                    <CopyButton text={value} label={`Salin ${label.toLowerCase()}`} iconOnly />
                  </div>
                ))}
              </dl>
            </Panel>
          )}

          {emails.length > 0 && (
            <Panel title="Balasan perusahaan">
              <ul className="grid gap-3">
                {emails.map((mail) => (
                  <li key={mail.id}>
                    <details className="group rounded-control border">
                      <summary className="cursor-pointer rounded-control px-4 py-3 hover:bg-hover">
                        <span className="text-item">{mail.subject || "Tanpa subjek"}</span>
                        <span className="block text-note text-muted">
                          {mail.fromAddress}, <span className="tabular">{formatDateTime(mail.createdAt, user.timezone)}</span>
                        </span>
                      </summary>
                      <div className="border-t px-4 py-3 break-words whitespace-pre-line">{mail.body || "Email ini tidak berisi teks."}</div>
                    </details>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

export default function ApplicationPage({ params }: PageProps<"/lamaran/[id]">) {
  return (
    <Page className="pt-2 md:pt-6">
      <BackLink href="/lamaran">Semua lamaran</BackLink>
      <Suspense
        fallback={
          <Loading className="grid gap-6">
            <Skeleton className="h-9 w-2/3" />
            <div className="grid gap-6 lg:grid-cols-12">
              <Skeleton className="h-96 rounded-panel lg:col-span-7" />
              <Skeleton className="h-72 rounded-panel lg:col-span-5" />
            </div>
          </Loading>
        }
      >
        <Application params={params} />
      </Suspense>
    </Page>
  );
}
