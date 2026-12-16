import { STEP_TEXT, trackSteps, type TrackStep } from "@/lib/applications/track";
import { cn } from "@/lib/utils";
import { TrackDot } from "./track-dot";

const reached = (step: TrackStep | undefined) => Boolean(step && step.state !== "belum");

/** Jalur Lamaran ringkas untuk daftar (DESIGN 3). */
export function ApplicationTrack({ className, label, ...input }: Parameters<typeof trackSteps>[0] & { className?: string; label?: string }) {
  const steps = trackSteps(input);
  return (
    <ol aria-label={label ?? "Jalur lamaran"} className={cn("flex w-full max-w-sm", className)}>
      {steps.map((step, i) => {
        const current = step.state !== "belum" && !reached(steps[i + 1]);
        return (
          <li key={step.id} className={cn("relative min-w-0", i < steps.length - 1 ? "flex-1" : "shrink-0")}>
            {i < steps.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute top-[7px] right-0 left-4 border-t-2",
                  reached(steps[i + 1]) ? "border-solid border-primary" : "border-dashed border-line-strong",
                )}
              />
            )}
            <span className="relative flex">
              <TrackDot state={step.state} size="sm" />
            </span>
            <span className={cn("mt-1 block text-tiny", current ? "text-text" : "font-medium text-muted")}>
              {step.label}
              <span className="sr-only">: {STEP_TEXT[step.state]}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
