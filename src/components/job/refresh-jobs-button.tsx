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
        run("perbarui", () => api<{ found: number; recommended: number; failedSources: string[] }>("/api/jobs/refresh", "POST"), {
          success: (r) => {
            const result = `${r.found} lowongan diambil; ${r.recommended} cocok dengan preferensi Anda.`;
            if (r.failedSources.length) return `${result} Sumber gagal: ${r.failedSources.join(", ")}. Periksa Admin → Galat.`;
            if (!r.found) return `${result} Periksa Admin → Sumber data untuk memastikan sumber aktif dan sudah dikonfigurasi.`;
            if (!r.recommended) return `${result} Coba ubah lokasi atau preferensi gaji.`;
            return result;
          },
        })
      }
    >
      {!busy("perbarui") && <RefreshCw aria-hidden />}
      Perbarui lowongan
    </Button>
  );
}
