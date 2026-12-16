import { Bell, CircleHelp, Mail } from "lucide-react";
import type { ReactNode } from "react";
import type { StepState } from "@/lib/applications/track";
import { SOURCE_LABEL, type ApplicationStatus, type ApplyMode } from "@/lib/constants/status";
import type { schema } from "@/lib/db/client";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TrackDot } from "./track-dot";

type Event = typeof schema.applicationEvents.$inferSelect;
type Node = { key: string; title: string; state: StepState | "info"; icon?: ReactNode; event?: Event; detail?: string; action?: ReactNode };

const SENT_VIA: Record<ApplyMode, string> = {
  email: "Terkirim via email",
  api: "Terkirim via mitra",
  terbantu: "Terkirim di situs asal",
};

function titleOf(event: Event, mode: ApplyMode, afterFailure: boolean) {
  const titles: Record<ApplicationStatus, string> = {
    menunggu_persetujuan: "Menunggu persetujuan",
    antre: afterFailure ? "Dikirim ulang" : "Disetujui",
    terkirim: SENT_VIA[mode],
    diproses: "Diproses",
    diterima: "Diterima",
    ditolak: "Belum lolos",
    gagal: "Gagal kirim",
    dibatalkan: "Dibatalkan",
  };
  if (event.kind === "perlu_konfirmasi") return "Balasan masuk, perlu jawaban Anda";
  if (event.kind === "pengingat") return "Belum ada kabar";
  if (event.kind === "catatan") return "Balasan masuk";
  return titles[event.status];
}

const FUTURE: Record<ApplicationStatus, { title: string; detail: string }[]> = {
  menunggu_persetujuan: [
    { title: "Terkirim", detail: "Menunggu persetujuan Anda" },
    { title: "Diproses", detail: "Belum terjadi" },
    { title: "Hasil", detail: "Belum terjadi" },
  ],
  antre: [
    { title: "Terkirim", detail: "Belum terkirim" },
    { title: "Diproses", detail: "Belum terjadi" },
    { title: "Hasil", detail: "Belum terjadi" },
  ],
  terkirim: [
    { title: "Diproses", detail: "Menunggu kabar perusahaan" },
    { title: "Hasil", detail: "Menunggu kabar" },
  ],
  diproses: [{ title: "Hasil", detail: "Menunggu kabar" }],
  gagal: [
    { title: "Diproses", detail: "Belum terjadi" },
    { title: "Hasil", detail: "Belum terjadi" },
  ],
  diterima: [],
  ditolak: [],
  dibatalkan: [],
};

type Props = { events: Event[]; status: ApplicationStatus; mode: ApplyMode; timeZone: string; letterAction?: ReactNode };

/** Jalur Lamaran lengkap: semua kejadian beserta sumber kabarnya, lalu langkah yang belum terjadi. */
export function Timeline({ events, status, mode, timeZone, letterAction }: Props) {
  const failedAt = events.findIndex((e) => e.status === "gagal");
  const statusEvents = events.filter((e) => e.kind === "status");
  const last = statusEvents.at(-1);
  const nodes: Node[] = events.map((event, i) => {
    const afterFailure = failedAt >= 0 && i > failedAt;
    const isLast = event === last;
    const state: Node["state"] =
      event.kind !== "status"
        ? "info"
        : event.status === "diterima" || event.status === "ditolak" || event.status === "gagal"
          ? event.status
          : event.status === "dibatalkan"
            ? "batal"
            : isLast && (event.status === "menunggu_persetujuan" || event.status === "diproses")
              ? "berjalan"
              : "selesai";
    const Icon = event.kind === "pengingat" ? Bell : event.kind === "catatan" ? Mail : CircleHelp;
    const title = titleOf(event, mode, afterFailure);
    return {
      key: event.id,
      title,
      state,
      icon: state === "info" ? <Icon aria-hidden className="size-3.5" /> : undefined,
      event,
      detail: event.detail === title ? "" : event.detail,
      action: event.status === "terkirim" && event.kind === "status" ? letterAction : undefined,
    };
  });
  for (const f of FUTURE[status]) nodes.push({ key: `nanti-${f.title}`, title: f.title, state: "belum", detail: f.detail });

  return (
    <ol>
      {nodes.map((node, i) => {
        const next = nodes[i + 1];
        const { event } = node;
        return (
          <li key={node.key} className="relative grid grid-cols-[1.25rem_1fr] gap-x-3 pb-5 last:pb-0">
            {next && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-6 bottom-0 left-[9px] border-l-2",
                  next.state === "belum" ? "border-dashed border-line-strong" : "border-solid border-primary",
                )}
              />
            )}
            {node.state === "info" ? (
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-progress-bg text-progress">{node.icon}</span>
            ) : (
              <TrackDot state={node.state} />
            )}
            <div className="min-w-0 -mt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <p className={cn("text-item", node.state === "belum" && "font-medium text-muted")}>{node.title}</p>
                {event && (
                  <time dateTime={event.createdAt.toISOString()} className="tabular text-note text-muted">
                    {formatDateTime(event.createdAt, timeZone)}
                  </time>
                )}
              </div>
              {node.detail && <p className="text-note text-muted">{node.detail}</p>}
              {event?.meta?.schedule && <p className="text-note">Jadwal: {event.meta.schedule}</p>}
              {event?.meta?.nextStep && <p className="text-note">Langkah: {event.meta.nextStep}</p>}
              {event?.meta?.reason && event.status === "ditolak" && <p className="text-note">Alasan: {event.meta.reason}</p>}
              {event && <p className="mt-0.5 text-tiny font-medium text-muted">Sumber: {SOURCE_LABEL[event.source]}</p>}
              {node.action && <div className="mt-2">{node.action}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
