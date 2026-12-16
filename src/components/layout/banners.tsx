import { BellOff, Hand, PauseCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { getShellState } from "@/lib/queries";
import { PauseButton } from "./pause-button";

/** Banner keadaan akun (DESIGN 5.3 dan 7). */
export async function Banners({ userId, hidePending = false }: { userId: string; hidePending?: boolean }) {
  const { paused, telegram, pending } = await getShellState(userId);
  const items = [
    !hidePending && pending > 0 && (
      <Notice
        key="tinjau"
        icon={<Hand aria-hidden />}
        title={`${pending} lamaran menunggu persetujuan`}
        action={
          <Button asChild>
            <Link href="/lamaran?tab=tindakan">Tinjau</Link>
          </Button>
        }
      >
        Tidak ada yang dikirim sebelum Anda menekan Lamar.
      </Notice>
    ),
    paused && (
      <Notice key="jeda" tone="progress" icon={<PauseCircle aria-hidden />} title="Lamar otomatis dijeda" action={<PauseButton paused />}>
        Lamaran yang antre tidak dikirim sampai Anda melanjutkan.
      </Notice>
    ),
    telegram !== "terhubung" && (
      <Notice
        key="telegram"
        tone={telegram === "terputus" ? "danger" : "neutral"}
        icon={<BellOff aria-hidden />}
        title={telegram === "terputus" ? "Notifikasi berhenti" : "Telegram belum terhubung"}
        action={
          <Button asChild variant="secondary">
            <Link href="/pengaturan#telegram">{telegram === "terputus" ? "Hubungkan lagi" : "Hubungkan"}</Link>
          </Button>
        }
      >
        {telegram === "terputus"
          ? "Bot tidak bisa mengirim pesan ke Telegram Anda."
          : "Hubungkan supaya kabar lamaran masuk ke ponsel Anda."}
      </Notice>
    ),
  ].filter(Boolean);
  return items.length ? <div className="mb-6 grid gap-3">{items}</div> : null;
}
