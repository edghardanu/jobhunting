"use client";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

/** Jeda dan Lanjutkan: menghentikan seluruh pengiriman yang belum berjalan. */
export function PauseButton({ paused, variant = "secondary", stacked = false, className }: { paused: boolean; variant?: "secondary" | "primary"; stacked?: boolean; className?: string }) {
  const { run, busy } = useAction();
  const Icon = paused ? Play : Pause;
  return (
    <Button
      variant={variant}
      busy={busy("jeda")}
      onClick={() =>
        run("jeda", () => api("/api/preferences", "PATCH", { paused: !paused }), {
          success: paused ? "Lamar otomatis dilanjutkan." : "Lamar otomatis dijeda. Lamaran yang antre tidak dikirim.",
        })
      }
      className={cn(stacked && "h-14 w-full flex-col gap-1 px-1 text-tiny md:h-14", className)}
    >
      {!busy("jeda") && <Icon aria-hidden />}
      {paused ? "Lanjutkan" : "Jeda"}
    </Button>
  );
}
