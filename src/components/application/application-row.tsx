import Link from "next/link";
import { formatDateTime } from "@/lib/format";
import type { ApplicationRow as Row } from "@/lib/queries";
import { ApplicationActions } from "./application-actions";
import { ApplicationTrack } from "./application-track";
import { StatusBadge } from "./status-badge";

/** Baris lamaran: posisi, perusahaan, Jalur Lamaran ringkas, waktu pembaruan (DESIGN 5.4). */
export function ApplicationRow({ row, timeZone, compact = false }: { row: Row; timeZone: string; compact?: boolean }) {
  return (
    <li className={`relative grid gap-x-6 gap-y-3 border-b px-4 py-4 transition-colors duration-150 last:border-b-0 hover:bg-hover ${compact ? "" : "lg:grid-cols-[minmax(0,5fr)_minmax(0,5fr)_minmax(0,4fr)] lg:items-center"}`}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-item">
            <Link
              href={`/lamaran/${row.id}`}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
            >
              {row.title}
            </Link>
          </h3>
          <p className="text-note text-muted">{row.company}</p>
        </div>
        <StatusBadge status={row.status} mode={row.mode} className={compact ? "" : "lg:hidden"} />
      </div>
      <ApplicationTrack
        status={row.status}
        mode={row.mode}
        approvedAt={row.approvedAt}
        sentAt={row.sentAt}
        processed={row.processed}
        label={`Jalur lamaran ${row.title}`}
      />
      <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 ${compact ? "" : "lg:justify-end"}`}>
        {!compact && <StatusBadge status={row.status} mode={row.mode} className="hidden lg:inline-flex" />}
        {row.needsAnswer ? (
          <span className="text-note font-semibold text-progress">Balasan perlu jawaban Anda</span>
        ) : (
          <time dateTime={row.updatedAt.toISOString()} className="tabular text-note text-muted">
            {formatDateTime(row.updatedAt, timeZone)}
          </time>
        )}
        {!compact && !row.needsAnswer && (
          <ApplicationActions id={row.id} status={row.status} mode={row.mode} compact className="relative z-10 empty:hidden lg:w-full lg:justify-end" />
        )}
      </div>
    </li>
  );
}
