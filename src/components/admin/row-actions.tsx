"use client";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

const ACTIONS = {
  blokir: ["Blokir", "Lowongan diblokir."],
  buka: ["Buka blokir", "Lowongan dibuka lagi."],
  tutup: ["Tutup", "Lowongan ditutup."],
  abaikan_laporan: ["Abaikan laporan", "Laporan ditandai selesai."],
} as const;

export function JobModeration({ jobId, actions }: { jobId: string; actions: (keyof typeof ACTIONS)[] }) {
  const { run, busy } = useAction();
  return (
    <div className="flex flex-wrap justify-end gap-1">
      {actions.map((action) => (
        <Button key={action} variant="secondary" className="md:h-9" busy={busy(action)} onClick={() => run(action, () => api(`/api/admin/jobs/${jobId}`, "PATCH", { action }), { success: ACTIONS[action][1] })}>
          {ACTIONS[action][0]}
        </Button>
      ))}
    </div>
  );
}

export function RetryQueueButton({ id }: { id: string }) {
  const { run, busy } = useAction();
  return (
    <Button variant="secondary" className="md:h-9" busy={busy("ulang")} onClick={() => run("ulang", () => api(`/api/admin/queue/${id}`, "POST"), { success: "Dijalankan ulang." })}>
      Jalankan ulang
    </Button>
  );
}
