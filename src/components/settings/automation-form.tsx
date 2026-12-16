"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { AUTO_THRESHOLD, MAX_DAILY_APPLICATIONS } from "@/lib/constants/options";
import { cn } from "@/lib/utils";

type Mode = "tinjau" | "otomatis";
type Props = { applyMode: Mode; dailyLimit: number; scoreThreshold: number; paused: boolean };

const MODES: { id: Mode; title: string; text: string }[] = [
  { id: "tinjau", title: "Tinjau dulu", text: "Setiap lamaran menunggu persetujuan Anda di web atau Telegram." },
  { id: "otomatis", title: "Otomatis penuh", text: "Lowongan dengan skor tinggi langsung dilamar, sampai batas harian." },
];

export function AutomationForm(props: Props) {
  const { run, busy } = useAction();
  const [limit, setLimit] = useState(props.dailyLimit);
  const [threshold, setThreshold] = useState(props.scoreThreshold);
  const [confirming, setConfirming] = useState(false);
  const patch = (key: string, body: object, success: string) => run(key, () => api("/api/preferences", "PATCH", body), { success });

  const choose = (mode: Mode) => {
    if (mode === props.applyMode) return;
    if (mode === "otomatis") setConfirming(true);
    else void patch("mode", { applyMode: mode }, "Setiap lamaran kini menunggu persetujuan Anda.");
  };
  const enable = async () => {
    const ok = await run(
      "mode",
      async () => {
        await api("/api/consents", "POST", { type: "lamar_otomatis", granted: true });
        return api("/api/preferences", "PATCH", { applyMode: "otomatis" });
      },
      { success: "Lamar otomatis penuh aktif." },
    );
    if (ok) setConfirming(false);
  };

  return (
    <div className="grid gap-7">
      <fieldset className="grid gap-3 md:grid-cols-2">
        <legend className="sr-only">Mode kontrol</legend>
        {MODES.map((m) => {
          const active = props.applyMode === m.id;
          return (
            <label key={m.id} className={cn("flex gap-3 rounded-panel border p-4 transition-colors duration-150 hover:bg-hover", active && "border-primary bg-info-bg hover:bg-info-bg")}>
              <input type="radio" name="mode" checked={active} disabled={busy("mode")} onChange={() => choose(m.id)} className="mt-0.5 size-5 shrink-0 accent-primary" />
              <span>
                <span className="block text-item">{m.title}</span>
                <span className="text-note text-muted">{m.text}</span>
              </span>
            </label>
          );
        })}
      </fieldset>

      <div>
        <p className="text-note font-semibold">
          Batas harian: <span className="tabular">{limit} lamaran</span>
        </p>
        <p className="text-note text-muted">Lamaran yang melewati batas dikirim besok pagi.</p>
        <Slider
          value={[limit]}
          onChange={([v]) => setLimit(v)}
          onCommit={([v]) => patch("batas", { dailyLimit: v }, `Batas harian menjadi ${v} lamaran.`)}
          min={1}
          max={MAX_DAILY_APPLICATIONS}
          step={1}
          labels={["Batas harian"]}
          format={(v) => `${v} lamaran`}
          className="max-w-md"
        />
      </div>

      {props.applyMode === "otomatis" && (
        <div>
          <p className="text-note font-semibold">
            Skor minimal untuk lamar otomatis: <span className="tabular">{threshold}</span>
          </p>
          <p className="text-note text-muted">Skor di bawah ini tetap menunggu persetujuan Anda.</p>
          <Slider
            value={[threshold]}
            onChange={([v]) => setThreshold(v)}
            onCommit={([v]) => patch("ambang", { scoreThreshold: v }, `Skor minimal menjadi ${v}.`)}
            min={AUTO_THRESHOLD}
            max={100}
            step={1}
            labels={["Skor minimal"]}
            format={String}
            className="max-w-md"
          />
        </div>
      )}

      <ToggleRow
        title="Jeda semua pengiriman"
        text="Lamaran yang antre tidak dikirim sampai Anda melanjutkan."
        checked={props.paused}
        busy={busy("jeda")}
        onChange={(paused) => patch("jeda", { paused }, paused ? "Lamar otomatis dijeda." : "Lamar otomatis dilanjutkan.")}
      />

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent
          title="Aktifkan lamar otomatis penuh?"
          footer={
            <>
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button onClick={enable} busy={busy("mode")}>
                Setuju dan aktifkan
              </Button>
            </>
          }
        >
          <ul className="grid list-disc gap-2 pl-5">
            <li>
              Surat dan CV dikirim ke perusahaan tanpa Anda tinjau dulu, untuk skor {threshold} ke atas dan paling banyak {limit} per hari.
            </li>
            <li>Hanya berlaku untuk lowongan yang bisa dilamar lewat email atau mitra. Lowongan di situs asal tetap Anda kirim sendiri.</li>
            <li>Lowongan dengan tanda kewaspadaan selalu menunggu persetujuan Anda.</li>
            <li>Anda bisa menjeda atau kembali ke Tinjau dulu kapan saja.</li>
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ToggleRow({ title, text, checked, busy, onChange }: { title: string; text: string; checked: boolean; busy?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-6">
      <span>
        <span className="block text-item">{title}</span>
        <span className="text-note text-muted">{text}</span>
      </span>
      <Switch checked={checked} disabled={busy} onCheckedChange={onChange} aria-label={title} />
    </label>
  );
}

export function NotificationToggles({ quietHours, dailyDigest }: { quietHours: boolean; dailyDigest: boolean }) {
  const { run, busy } = useAction();
  const patch = (body: object) => run(Object.keys(body)[0], () => api("/api/preferences", "PATCH", body), { success: "Pengaturan notifikasi tersimpan." });
  return (
    <div className="mt-6 grid gap-5 border-t pt-5">
      <ToggleRow title="Jam tenang" text="Tidak ada pesan pukul 21.00 sampai 07.00. Kabarnya dikirim setelah itu." checked={quietHours} busy={busy("quietHours")} onChange={(v) => patch({ quietHours: v })} />
      <ToggleRow title="Ringkasan harian" text="Semua kabar digabung menjadi satu pesan setiap pukul 07.00." checked={dailyDigest} busy={busy("dailyDigest")} onChange={(v) => patch({ dailyDigest: v })} />
    </div>
  );
}
