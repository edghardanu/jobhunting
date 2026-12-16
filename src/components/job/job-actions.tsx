"use client";
import { Bookmark, BookmarkCheck, FileText } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/application/status-badge";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { APPLY_MODE, type ApplicationStatus, type ApplyMode } from "@/lib/constants/status";
import type { MatchView } from "@/lib/queries";
import { cn } from "@/lib/utils";

type Created = { id: string; mode: ApplyMode; status: ApplicationStatus };

/** Simpan dan Lamar. Lowongan yang sudah dilamar menampilkan statusnya. */
export function JobActions({ item, layout }: { item: MatchView; layout: "row" | "panel" }) {
  const { run, busy, router } = useAction();
  const { job, application, matchId } = item;
  const row = layout === "row";
  const size = row ? "md:h-9 md:px-3" : undefined;

  if (application && application.status !== "menunggu_persetujuan") {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={application.status} mode={job.mode} />
        <Button asChild variant="secondary" className={size}>
          <Link href={`/lamaran/${application.id}`}>Lihat lamaran</Link>
        </Button>
      </div>
    );
  }

  const apply = (review: boolean) => {
    const opensPage = review || job.mode === "terbantu";
    return run(review ? "surat" : "lamar", () => api<Created>("/api/applications", "POST", { jobId: job.id, review }), {
      success: opensPage ? undefined : "Disetujui. Lamaran masuk antrean kirim.",
      refresh: !opensPage,
    }).then((created) => {
      if (created && opensPage) router.push(`/lamaran/${created.id}`);
    });
  };
  const save = () =>
    run("simpan", () => api(`/api/matches/${matchId}`, "PATCH", { action: item.saved ? "batal_simpan" : "simpan" }));

  const SaveIcon = item.saved ? BookmarkCheck : Bookmark;
  return (
    <div className={cn("flex items-center gap-2", !row && "flex-row-reverse flex-wrap justify-end")}>
      {matchId && (
        <Button variant="ghost" className={size} onClick={save} busy={busy("simpan")} aria-pressed={item.saved}>
          {!busy("simpan") && <SaveIcon aria-hidden />}
          {item.saved ? "Tersimpan" : "Simpan"}
        </Button>
      )}
      {!row && job.mode !== "terbantu" && (
        <Button variant="secondary" onClick={() => (application ? router.push(`/lamaran/${application.id}`) : apply(true))} busy={busy("surat")}>
          {!busy("surat") && <FileText aria-hidden />}
          Lihat surat
        </Button>
      )}
      <Button className={cn(size, !row && "flex-1 md:min-w-36 md:flex-none")} onClick={() => apply(false)} busy={busy("lamar")}>
        {APPLY_MODE[job.mode].action}
      </Button>
    </div>
  );
}
