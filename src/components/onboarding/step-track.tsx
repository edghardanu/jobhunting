import Link from "next/link";
import { TrackDot } from "@/components/application/track-dot";
import { cn } from "@/lib/utils";

export const STEPS = ["Unggah CV", "Periksa profil", "Preferensi", "Hubungkan Telegram"] as const;

/** Indikator langkah memakai bahasa visual Jalur Lamaran. Langkah yang sudah terbuka bisa diklik. */
export function StepTrack({ current, reachable }: { current: number; reachable: number }) {
  return (
    <nav aria-label="Langkah pendaftaran">
      <ol className="flex">
        {STEPS.map((label, i) => {
          const step = i + 1;
          const state = step < current ? "selesai" : step === current ? "berjalan" : "belum";
          const content = (
            <>
              <TrackDot state={state} />
              <span className={cn("mt-1.5 block text-tiny md:text-note", step === current ? "font-bold text-text" : "sr-only text-muted sm:not-sr-only")}>{label}</span>
            </>
          );
          return (
            <li key={label} aria-current={step === current ? "step" : undefined} className={cn("relative", step < STEPS.length && "flex-1")}>
              {step < STEPS.length && (
                <span aria-hidden className={cn("absolute top-[9px] right-0 left-5 border-t-2", step < current ? "border-solid border-primary" : "border-dashed border-line-strong")} />
              )}
              {step !== current && step <= reachable ? (
                <Link href={`/onboarding?langkah=${step}`} className="relative inline-flex flex-col items-start pr-2 before:absolute before:-inset-3 hover:underline">
                  {content}
                </Link>
              ) : (
                <div className="relative inline-flex flex-col items-start pr-2">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-note text-muted">
        Langkah {current} dari {STEPS.length}
      </p>
    </nav>
  );
}
