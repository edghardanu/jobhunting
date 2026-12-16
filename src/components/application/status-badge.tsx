import { Ban, CircleCheck, CircleX, Clock, Hand, Hourglass, Send, TriangleAlert, type LucideIcon } from "lucide-react";
import { STATUS_LABEL, type ApplicationStatus, type ApplyMode } from "@/lib/constants/status";
import { cn } from "@/lib/utils";

const STYLE: Record<ApplicationStatus, { icon: LucideIcon; tone: string }> = {
  menunggu_persetujuan: { icon: Hand, tone: "bg-info-bg text-info" },
  antre: { icon: Clock, tone: "bg-neutral-bg text-neutral" },
  terkirim: { icon: Send, tone: "bg-info-bg text-info" },
  diproses: { icon: Hourglass, tone: "bg-progress-bg text-progress" },
  diterima: { icon: CircleCheck, tone: "bg-success-bg text-success" },
  ditolak: { icon: CircleX, tone: "bg-danger-bg text-danger" },
  gagal: { icon: TriangleAlert, tone: "bg-danger-bg text-danger" },
  dibatalkan: { icon: Ban, tone: "bg-neutral-bg text-neutral" },
};

/** Lamaran terbantu yang sudah disiapkan belum dikirim siapa pun: yang ditunggu adalah pengguna. */
export const statusText = (status: ApplicationStatus, mode?: ApplyMode) =>
  status === "antre" && mode === "terbantu" ? "Perlu Anda kirim" : STATUS_LABEL[status];

export function StatusBadge({ status, mode, className }: { status: ApplicationStatus; mode?: ApplyMode; className?: string }) {
  const assisted = status === "antre" && mode === "terbantu";
  const { icon, tone } = STYLE[status];
  const Icon = assisted ? Hand : icon;
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-tiny whitespace-nowrap", assisted ? "bg-info-bg text-info" : tone, className)}>
      <Icon aria-hidden className="size-3.5" />
      {statusText(status, mode)}
    </span>
  );
}
