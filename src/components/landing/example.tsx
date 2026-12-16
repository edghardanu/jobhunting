import { TrackDot } from "@/components/application/track-dot";
import { StatusBadge } from "@/components/application/status-badge";
import type { StepState } from "@/lib/applications/track";
import { cn } from "@/lib/utils";

const STEPS: { title: string; time?: string; detail?: string; state: StepState }[] = [
  { title: "Disetujui", time: "14 Des, 09.02", state: "selesai" },
  { title: "Terkirim via email", time: "14 Des, 09.03", state: "selesai" },
  { title: "Diproses", time: "15 Des, 14.20", detail: "Undangan wawancara", state: "berjalan" },
  { title: "Hasil", detail: "Menunggu kabar", state: "belum" },
];

const MESSAGE = [
  ["Posisi", "Frontend Developer"],
  ["Perusahaan", "PT Contoh Digital"],
  ["Detail", "Diundang wawancara daring"],
  ["Jadwal", "18 Des 2026, 10.00 WIB"],
];

/** Contoh Jalur Lamaran dan pesan bot. Datanya contoh, dan diberi label begitu. */
export function LandingExample() {
  return (
    <figure className="grid gap-0">
      <div className="panel p-5 md:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-item">Frontend Developer</p>
            <p className="text-note text-muted">PT Contoh Digital, Jakarta (hybrid)</p>
          </div>
          <StatusBadge status="diproses" />
        </div>
        <ol>
          {STEPS.map((step, i) => (
            <li key={step.title} className="relative grid grid-cols-[1.25rem_1fr] gap-x-3 pb-5 last:pb-0">
              {i < STEPS.length - 1 && (
                <span aria-hidden className={cn("absolute top-6 bottom-0 left-[9px] border-l-2", STEPS[i + 1].state === "belum" ? "border-dashed border-line-strong" : "border-primary")} />
              )}
              <TrackDot state={step.state} />
              <div className="-mt-0.5">
                <div className="flex justify-between gap-4">
                  <p className={cn("text-item", step.state === "belum" && "font-medium text-muted")}>{step.title}</p>
                  <p className="tabular text-note text-muted">{step.time}</p>
                </div>
                {step.detail && <p className="text-note text-muted">{step.detail}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="relative z-10 -mt-3 ml-auto w-[min(21rem,92%)] rounded-panel rounded-br-[4px] bg-info-bg p-4 text-note shadow-float">
        <p className="mb-1 text-tiny text-info">Pesan dari bot Telegram</p>
        <p className="font-bold">🟡 Lamaran diproses</p>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3">
          {MESSAGE.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <figcaption className="mt-3 text-right text-tiny font-medium text-muted">Contoh tampilan, bukan lamaran sungguhan</figcaption>
    </figure>
  );
}
