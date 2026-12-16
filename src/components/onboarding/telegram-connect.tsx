"use client";
import { CircleCheck, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

type Link = { url: string; qr: string; expiresAt: string; localToken: string | null };
export type TelegramState = "terhubung" | "terputus" | "belum";

/** Menghubungkan bot: tombol di ponsel, kode QR di desktop (DESIGN 5.2). */
export function TelegramConnect({ state }: { state: TelegramState }) {
  const { run, busy, router } = useAction();
  const [link, setLink] = useState<Link | null>(null);
  const [expired, setExpired] = useState(false);

  const create = () =>
    run("buat", () => api<Link>("/api/telegram/link-token", "POST"), { refresh: false }).then((created) => {
      if (!created) return;
      setExpired(false);
      setLink(created);
    });

  // Menunggu pengguna menekan Start di Telegram.
  useEffect(() => {
    if (!link || expired || state === "terhubung") return;
    const timer = setInterval(async () => {
      if (Date.now() > new Date(link.expiresAt).getTime()) return setExpired(true);
      if (document.hidden) return;
      const current = await api<{ state: TelegramState }>("/api/telegram").catch(() => null);
      if (current?.state === "terhubung") {
        setLink(null);
        router.refresh();
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [link, expired, state, router]);

  if (state === "terhubung") {
    return (
      <div className="grid justify-items-start gap-4">
        <p className="inline-flex items-center gap-2 text-item text-success">
          <CircleCheck aria-hidden className="size-5" />
          Telegram terhubung
        </p>
        <p className="text-muted">Persetujuan lamaran dan kabar perusahaan dikirim ke Telegram Anda.</p>
        <Button
          variant="secondary"
          busy={busy("putus")}
          onClick={() => run("putus", () => api("/api/telegram", "DELETE"), { success: "Telegram diputus. Notifikasi berhenti." })}
        >
          Putuskan
        </Button>
      </div>
    );
  }

  if (!link || expired) {
    return (
      <div className="grid justify-items-start gap-4">
        {state === "terputus" && (
          <Notice tone="danger" title="Notifikasi berhenti">
            Bot diblokir atau obrolannya dihapus. Hubungkan lagi untuk menerima kabar.
          </Notice>
        )}
        {expired && <p className="text-note text-danger">Tautan kedaluwarsa. Buat tautan baru.</p>}
        <p>Setujui lamaran dan terima kabar perusahaan langsung dari Telegram. Anda bisa memutusnya kapan saja.</p>
        <Button onClick={create} busy={busy("buat")}>
          {!busy("buat") && <MessageCircle aria-hidden />}
          {state === "terputus" ? "Hubungkan lagi" : "Hubungkan Telegram"}
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="hidden items-center gap-6 md:flex">
        {/* eslint-disable-next-line @next/next/no-img-element -- kode QR berupa data URL, tidak perlu dioptimalkan */}
        <img src={link.qr} alt="Kode QR untuk membuka bot Telegram" width={180} height={180} className="rounded-control border bg-white p-1" />
        <ol className="grid list-decimal gap-2 pl-5">
          <li>Pindai kode ini dengan kamera ponsel.</li>
          <li>Telegram terbuka di obrolan bot kami.</li>
          <li>Tekan Start.</li>
        </ol>
      </div>
      <div className="grid justify-items-start gap-3 md:hidden">
        <Button asChild size="lg">
          <a href={link.url} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            Buka Telegram
          </a>
        </Button>
        <p>Setelah Telegram terbuka, tekan Start.</p>
      </div>
      <p className="text-note text-muted" role="status">
        Menunggu Anda menekan Start. Tautan berlaku 10 menit dan hanya sekali pakai.{" "}
        <a href={link.url} target="_blank" rel="noopener noreferrer" className="link hidden md:inline">
          Buka di komputer ini
        </a>
      </p>
      {link.localToken && (
        <Notice
          tone="neutral"
          title="Mode lokal"
          action={
            <Button
              variant="secondary"
              busy={busy("simulasi")}
              onClick={() => run("simulasi", () => api("/api/dev/telegram", "POST", { text: `/start ${link.localToken}` }))}
            >
              Simulasikan Start
            </Button>
          }
        >
          Token bot belum diisi, jadi kode QR ini belum mengarah ke bot sungguhan.
        </Notice>
      )}
    </div>
  );
}
