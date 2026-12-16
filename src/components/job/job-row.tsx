"use client";
import Link from "next/link";
import type { MouseEvent } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatSalary } from "@/lib/format";
import { placeLine, skillLine } from "@/lib/job-text";
import type { MatchView } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { ApplyModeBadge } from "./apply-mode-badge";
import { CompanyMark } from "./company-mark";
import { JobActions } from "./job-actions";
import { MatchScoreInline } from "./match-score";

type Props = { item: MatchView; selected?: boolean; onSelect?: (event: MouseEvent) => void };

/** Baris lowongan di dalam satu panel, dipisah garis tipis (DESIGN 4.1). */
export function JobRow({ item, selected = false, onSelect }: Props) {
  const { job, reasons } = item;
  return (
    <li
      className={cn(
        "relative flex gap-3 border-b px-4 py-4 transition-colors duration-150 last:border-b-0 hover:bg-hover",
        // Hanya di desktop, saat panel detailnya terlihat.
        selected &&
          "lg:bg-info-bg/50 lg:before:absolute lg:before:inset-y-0 lg:before:left-0 lg:before:w-[3px] lg:before:bg-primary lg:hover:bg-info-bg/50",
      )}
    >
      <CompanyMark name={job.company} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-item">
            <Link
              href={`/lowongan/${job.id}`}
              onClick={onSelect}
              aria-current={selected || undefined}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
            >
              {job.title}
            </Link>
          </h3>
          <MatchScoreInline score={item.score} />
        </div>
        <p className="text-note text-muted">
          {job.company}, {placeLine(job)}
        </p>
        <p className="tabular mt-1 text-note">{formatSalary(job.salaryMin, job.salaryMax)}</p>
        {reasons && <p className="text-note text-muted">{skillLine(reasons)}</p>}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <ApplyModeBadge mode={job.mode} />
          <div className="relative z-10 ml-auto">
            <JobActions item={item} layout="row" />
          </div>
        </div>
      </div>
    </li>
  );
}

export function JobListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex gap-3 border-b px-4 py-4 last:border-b-0" aria-hidden>
          <Skeleton className="size-11 shrink-0" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="w-3/5" />
            <Skeleton className="w-2/5" />
            <Skeleton className="w-1/3" />
            <Skeleton className="w-1/2" />
          </div>
        </li>
      ))}
    </ul>
  );
}
