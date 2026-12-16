"use client";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { APPLY_MODE, type ApplicationStatus, type ApplyMode } from "@/lib/constants/status";
import { cn } from "@/lib/utils";

type Props = { id: string; status: ApplicationStatus; mode: ApplyMode; compact?: boolean; className?: string };

const SENT = { email: "Disetujui. Lamaran masuk antrean kirim.", api: "Disetujui. Lamaran masuk antrean kirim.", terbantu: "Lamaran disiapkan. Tinggal Anda kirim." };

/** Aksi utama sesuai status: Lamar, Lewati, Sudah saya lamar, Kirim ulang, Batalkan. */
export function ApplicationActions({ id, status, mode, compact = false, className }: Props) {
  const { run, busy } = useAction();
  const act = (action: string, success: string) => () => run(action, () => api(`/api/applications/${id}`, "PATCH", { action }), { success });
  const size = compact ? "md:h-9 md:px-3" : undefined;

  const buttons = {
    menunggu_persetujuan: (
      <>
        <Button variant="secondary" className={size} busy={busy("batalkan")} onClick={act("batalkan", "Lowongan dilewati.")}>
          Lewati
        </Button>
        <Button className={size} busy={busy("setujui")} onClick={act("setujui", SENT[mode])}>
          {APPLY_MODE[mode].action}
        </Button>
      </>
    ),
    antre:
      mode === "terbantu" ? (
        <>
          {!compact && (
            <Button variant="ghost" busy={busy("batalkan")} onClick={act("batalkan", "Lamaran dibatalkan.")}>
              Batalkan
            </Button>
          )}
          <Button className={size} busy={busy("sudah_dilamar")} onClick={act("sudah_dilamar", "Ditandai terkirim.")}>
            Sudah saya lamar
          </Button>
        </>
      ) : compact ? null : (
        <Button variant="secondary" busy={busy("batalkan")} onClick={act("batalkan", "Lamaran dibatalkan.")}>
          Batalkan
        </Button>
      ),
    gagal: (
      <>
        {!compact && (
          <Button variant="ghost" busy={busy("batalkan")} onClick={act("batalkan", "Lamaran dibatalkan.")}>
            Batalkan
          </Button>
        )}
        <Button className={size} busy={busy("kirim_ulang")} onClick={act("kirim_ulang", "Masuk antrean kirim ulang.")}>
          Kirim ulang
        </Button>
      </>
    ),
  }[status as "menunggu_persetujuan" | "antre" | "gagal"];

  return buttons ? <div className={cn("flex flex-wrap items-center gap-2", className)}>{buttons}</div> : null;
}
