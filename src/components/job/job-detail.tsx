import { ExternalLink } from "lucide-react";
import { Notice } from "@/components/ui/notice";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { EDUCATION_OPTIONS, JOB_TYPE_OPTIONS, labelOf } from "@/lib/constants/options";
import { APPLY_MODE } from "@/lib/constants/status";
import { formatDate, joinNatural, jobSalary } from "@/lib/format";
import { BLOCK_LABEL, placeLine } from "@/lib/job-text";
import type { MatchView } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ApplyModeBadge } from "./apply-mode-badge";
import { CompanyMark } from "./company-mark";
import { NotRelevantButton, ReportButton } from "./feedback";
import { JobActions } from "./job-actions";
import { MatchScore } from "./match-score";

type Props = {
  item: MatchView;
  /** undefined: masih dimuat. */
  description?: string;
  blockedBy?: string | null;
  /** h1 di halaman penuh, h2 di panel. */
  headingLevel: "h1" | "h2";
  onRemoved?: () => void;
  /** Bilah aksi: menempel di bawah layar ponsel, atau di bawah panel. */
  barClassName?: string;
  className?: string;
};

const experienceText = (years: number | null) =>
  years === null ? "Tidak disebutkan" : years <= 0 ? "Terbuka untuk lulusan baru" : `Minimal ${years.toLocaleString("id-ID")} tahun`;

export function JobDetail({ item, description, blockedBy, headingLevel: Heading, onRemoved, barClassName, className }: Props) {
  const { job, reasons } = item;
  const facts = [
    ["Pengalaman", experienceText(job.minExperience)],
    ["Pendidikan", job.minEducation ? `Minimal ${labelOf(EDUCATION_OPTIONS, job.minEducation)}` : "Tidak disebutkan"],
    ["Jenis kerja", labelOf(JOB_TYPE_OPTIONS, job.jobType) || "Tidak disebutkan"],
    ["Berlaku sampai", formatDate(job.expiresAt)],
  ];
  const salary = reasons?.components.find((c) => c.id === "gaji");
  const closed = blockedBy === "diblokir" || blockedBy === "tidak_aktif";

  return (
    <article className={cn("flex min-h-0 flex-col", className)}>
      <div className="grid min-h-0 flex-1 content-start gap-6 overflow-y-auto overscroll-contain p-4 md:p-6">
        <header className="flex gap-4">
          <CompanyMark name={job.company} className="size-12" />
          <div className="min-w-0">
            <Heading className="text-section">{job.title}</Heading>
            <p className="text-note text-muted">
              {job.company}, {placeLine(job)}
            </p>
            <p className="tabular mt-1 text-item">{jobSalary(job)}</p>
          </div>
        </header>

        {blockedBy && BLOCK_LABEL[blockedBy] && <Notice tone="progress">{BLOCK_LABEL[blockedBy]}</Notice>}
        {job.cautions.length > 0 && (
          <Notice tone="danger" title="Periksa lowongan ini baik-baik">
            {job.cautions.join(". ")}. Jangan mengirim uang atau data perbankan.
          </Notice>
        )}

        {reasons && (
          <section className="grid gap-3">
            <h3 className="text-item">Alasan kecocokan</h3>
            <ul className="grid gap-1 text-body">
              {reasons.matchedSkills.length > 0 && <li>Keahlian yang cocok: {joinNatural(reasons.matchedSkills.slice(0, 8))}</li>}
              {reasons.missingSkills.length > 0 && <li>Keahlian yang kurang: {joinNatural(reasons.missingSkills.slice(0, 8))}</li>}
              {reasons.highlights
                .filter((h) => !h.endsWith(" sesuai"))
                .map((h) => (
                  <li key={h}>{h}</li>
                ))}
              {salary && salary.points < salary.max && <li>{salary.note}</li>}
            </ul>
            <MatchScore score={item.score} reasons={reasons} />
          </section>
        )}

        <section className="grid gap-1.5">
          <h3 className="text-item">Cara melamar</h3>
          <ApplyModeBadge mode={job.mode} className="text-text" />
          <p className="text-note text-muted">{APPLY_MODE[job.mode].explain}</p>
        </section>

        <section>
          <h3 className="sr-only">Syarat</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-note text-muted">{label}</dt>
                <dd className="tabular text-note font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="grid gap-2">
          <h3 className="text-item">Deskripsi</h3>
          {description === undefined ? (
            <Loading className="grid gap-2">
              {["w-full", "w-11/12", "w-4/5", "w-2/3"].map((w) => (
                <Skeleton key={w} className={w} />
              ))}
            </Loading>
          ) : (
            <div className="max-w-[70ch] text-body break-words whitespace-pre-line">
              {description || "Sumber tidak memberi deskripsi."}
            </div>
          )}
          {job.isSnippet && (
            <p className="text-note text-muted">Sumber ini hanya memberi cuplikan. Baca deskripsi lengkap di situs asal.</p>
          )}
          {job.url && (
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="link inline-flex w-fit items-center gap-1.5 text-note"
            >
              Buka di situs asal
              <ExternalLink aria-hidden className="size-4" />
            </a>
          )}
        </section>

        <footer className="grid gap-2 border-t pt-4">
          <p className="text-note text-muted">
            Sumber:{" "}
            {job.url && !job.isOwn ? (
              <a href={job.url} target="_blank" rel="noopener" className="link">
                {job.sourceName}
              </a>
            ) : (
              job.sourceName
            )}
            {job.postedAt && `, tayang ${formatDate(job.postedAt)}`}
          </p>
          <div className="-ml-4 flex flex-wrap">
            {item.matchId && !item.application && <NotRelevantButton matchId={item.matchId} onDone={onRemoved} />}
            {!job.isOwn && <ReportButton jobId={job.id} onDone={onRemoved} />}
          </div>
        </footer>
      </div>
      {(!closed || item.application) && (
        <div className={cn("border-t bg-surface px-4 py-3 md:px-6", barClassName)}>
          <JobActions item={item} layout="panel" />
        </div>
      )}
    </article>
  );
}

export function JobDetailSkeleton() {
  return (
    <Loading className="grid gap-6 p-4 md:p-6">
      <div className="flex gap-4">
        <Skeleton className="size-12" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="w-1/2" />
          <Skeleton className="w-1/3" />
        </div>
      </div>
      <Skeleton className="h-16" />
      <Skeleton className="h-32" />
      <Skeleton className="h-48" />
    </Loading>
  );
}
