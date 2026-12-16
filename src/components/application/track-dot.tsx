import { Check, Minus, X } from "lucide-react";
import type { StepState } from "@/lib/applications/track";
import { cn } from "@/lib/utils";

const RING: Record<StepState, string> = {
  selesai: "border-primary",
  berjalan: "border-primary",
  belum: "border-line-strong",
  dilewati: "border-line-strong",
  diterima: "border-success",
  ditolak: "border-danger",
  gagal: "border-danger",
  batal: "border-neutral",
};

const FILL: Partial<Record<StepState, string>> = {
  diterima: "bg-success",
  ditolak: "bg-danger",
  gagal: "bg-danger",
  batal: "bg-neutral",
};

/**
 * Titik tetap terpasang saat status berubah, sehingga pengisiannya beranimasi
 * (track-fill) dan diam saat halaman pertama dimuat.
 */
export function TrackDot({ state, size = "md" }: { state: StepState; size?: "sm" | "md" }) {
  const filled = !["belum", "dilewati", "berjalan"].includes(state);
  const Icon = state === "diterima" ? Check : state === "ditolak" ? X : state === "batal" ? Minus : null;
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-surface",
        size === "sm" ? "size-4" : "size-5",
        RING[state],
      )}
    >
      <span className={cn("absolute inset-y-0 left-0 w-1/2 bg-primary transition-opacity duration-200", state === "berjalan" ? "opacity-100" : "opacity-0")} />
      <span data-filled={filled} className={cn("track-fill absolute -inset-0.5 rounded-full", FILL[state] ?? "bg-primary")} />
      {Icon && <Icon strokeWidth={3.5} className={cn("relative text-surface", size === "sm" ? "size-2.5" : "size-3")} />}
      {state === "gagal" && <span className={cn("relative font-extrabold text-surface", size === "sm" ? "text-[10px] leading-none" : "text-tiny")}>!</span>}
    </span>
  );
}
