"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { api } from "@/lib/api";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

const EVERY = 5000;

/**
 * Menjaga halaman admin tetap terkini selama tab peramban terlihat. Isi halaman hanya dimuat ulang
 * bila datanya berubah, sehingga formulir yang terbuka dan posisi gulir tidak terganggu.
 */
export function AdminLive({ tab, version, loadedAt }: { tab: string; version: string; loadedAt: number }) {
  const router = useRouter();
  const [check, setCheck] = useState({ at: 0, failed: false });
  const [, startRefresh] = useTransition();

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let running = false;
    const run = async () => {
      if (running) return;
      clearTimeout(timer);
      if (!document.hidden) {
        running = true;
        try {
          const latest = await api<{ version: string }>(`/api/admin/live?tab=${tab}`, "GET", undefined, controller.signal);
          if (controller.signal.aborted) return;
          setCheck({ at: Date.now(), failed: false });
          if (latest.version !== version) startRefresh(() => router.refresh());
        } catch {
          if (controller.signal.aborted) return;
          setCheck((c) => ({ ...c, failed: true }));
        }
        running = false;
      }
      timer = setTimeout(run, EVERY);
    };
    const onVisible = () => void (document.hidden || run());
    timer = setTimeout(run, EVERY);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tab, version, router]);

  return (
    <p className="tabular inline-flex items-center gap-2 text-note text-muted">
      <span aria-hidden className={cn("size-2 rounded-full", check.failed ? "bg-danger" : "bg-success")} />
      {check.failed ? "Terputus, mencoba lagi" : `Langsung, diperbarui ${formatClock(Math.max(check.at, loadedAt))}`}
    </p>
  );
}
