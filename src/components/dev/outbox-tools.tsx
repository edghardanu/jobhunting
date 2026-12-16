"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

type Key = { text: string; callback_data?: string; url?: string };

/** Tombol inline pesan bot, bisa ditekan seperti di Telegram. */
export function BotKeyboard({ rows, messageId }: { rows: Key[][]; messageId: number }) {
  const { run, busy } = useAction();
  return (
    <div className="mt-2 grid gap-1">
      {rows.filter((r) => r.length).map((row, i) => (
        <div key={i} className="flex gap-1">
          {row.map((key) =>
            key.url ? (
              <Button key={key.text} asChild variant="secondary" className="min-w-0 flex-1">
                <a href={key.url} target="_blank" rel="noopener noreferrer">
                  {key.text}
                </a>
              </Button>
            ) : (
              <Button key={key.text} variant="secondary" className="min-w-0 flex-1" busy={busy(key.callback_data)} onClick={() => run(key.callback_data!, () => api("/api/dev/telegram", "POST", { data: key.callback_data, messageId }))}>
                {key.text}
              </Button>
            ),
          )}
        </div>
      ))}
    </div>
  );
}

export function BotInput() {
  const { run, busy } = useAction();
  const [text, setText] = useState("");
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (text.trim() && (await run("kirim", () => api("/api/dev/telegram", "POST", { text })))) setText("");
  };
  return (
    <form onSubmit={send} className="flex gap-2">
      <Input aria-label="Pesan ke bot" placeholder="/status" value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" busy={busy("kirim")}>
        Kirim
      </Button>
    </form>
  );
}

const REPLIES = {
  "Undangan wawancara":
    "Halo,\n\nTerima kasih atas lamaran Anda. Kami mengundang Anda mengikuti wawancara daring pada 18 Desember 2026 pukul 10.00 WIB. Mohon konfirmasi kehadiran dengan membalas email ini sebelum 17 Desember 2026.\n\nSalam,\nTim Rekrutmen",
  Penolakan:
    "Halo,\n\nTerima kasih atas ketertarikan Anda. Setelah meninjau lamaran, mohon maaf kami belum dapat melanjutkan proses Anda karena posisi ini sudah terisi.\n\nSalam,\nTim Rekrutmen",
  Penawaran:
    "Halo,\n\nSelamat, Anda diterima di posisi ini. Surat penawaran kerja kami lampirkan. Mohon balas sebelum 22 Desember 2026.\n\nSalam,\nTim Rekrutmen",
  "Balasan ambigu": "Halo, email Anda sudah kami baca. Nanti kami kabari ya.",
};

/** Membalas email lamaran seolah-olah dari perusahaan. */
export function ReplyAsCompany({ emailId }: { emailId: string }) {
  const { run, busy } = useAction();
  return (
    <div className="mt-3 border-t pt-3">
      <p className="mb-2 text-note font-semibold">Balas sebagai perusahaan</p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(REPLIES).map(([label, text]) => (
          <Button key={label} variant="secondary" className="md:h-9" busy={busy(label)} onClick={() => run(label, () => api("/api/dev/reply", "POST", { emailId, text }), { success: "Balasan terkirim ke alamat lamaran." })}>
            {label}
          </Button>
        ))}
      </div>
    </div>
  );
}
