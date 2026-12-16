"use client";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

export function RefreshJobsButton() {
  const { run, busy } = useAction();
  return (
    <Button
      variant="secondary"
      busy={busy("perbarui")}
      onClick={() =>
        run("perbarui", () => api<{ recommended: number }>("/api/jobs/refresh", "POST"), {
          success: (r) => (r.recommended ? `${r.recommended} lowongan cocok dengan preferensi Anda.` : "Belum ada lowongan baru yang cocok."),
        })
      }
    >
      {!busy("perbarui") && <RefreshCw aria-hidden />}
      Perbarui lowongan
    </Button>
  );
}
