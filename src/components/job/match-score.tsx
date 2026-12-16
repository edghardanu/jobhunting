import { ChevronDown } from "lucide-react";
import { AUTO_THRESHOLD, RECOMMEND_THRESHOLD } from "@/lib/constants/options";
import { COMPONENT_LABEL, type MatchReasons } from "@/lib/matching/types";
import { cn } from "@/lib/utils";

export const scoreWord = (score: number) =>
  score >= AUTO_THRESHOLD ? "Sangat cocok" : score >= RECOMMEND_THRESHOLD ? "Cocok" : "Kurang cocok";

const barTone = (score: number) => (score >= RECOMMEND_THRESHOLD ? "bg-primary" : "bg-neutral");

function Bar({ value, className, tone = "bg-primary" }: { value: number; className?: string; tone?: string }) {
  return (
    <span aria-hidden className={cn("block h-1.5 overflow-hidden rounded-full bg-border", className)}>
      <span className={cn("block h-full rounded-full", tone)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  );
}

/** Angka dan batang untuk baris daftar. */
export function MatchScoreInline({ score }: { score: number }) {
  return (
    <span className="inline-grid w-20 shrink-0 gap-1 text-right">
      <span className="tabular text-note font-bold whitespace-nowrap">{score}% cocok</span>
      <Bar value={score} tone={barTone(score)} />
    </span>
  );
}

/** Skor dengan rincian lima komponen yang bisa dibuka (DESIGN 4.3). */
export function MatchScore({ score, reasons, defaultOpen = false }: { score: number; reasons: MatchReasons; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group rounded-panel border">
      <summary className="flex min-h-11 list-none items-center gap-4 rounded-panel px-4 py-3 hover:bg-hover [&::-webkit-details-marker]:hidden">
        <span className="tabular text-section">{score}%</span>
        <span className="grid flex-1 gap-1.5">
          <span className="text-note font-semibold">{scoreWord(score)}</span>
          <Bar value={score} tone={barTone(score)} />
        </span>
        <span className="inline-flex items-center gap-1 text-note text-muted">
          Rincian
          <ChevronDown aria-hidden className="size-4 transition-transform duration-150 group-open:rotate-180" />
        </span>
      </summary>
      <dl className="grid gap-3 border-t px-4 py-4">
        {reasons.components.map((c) => (
          <div key={c.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
            <dt className="text-note font-semibold">{COMPONENT_LABEL[c.id]}</dt>
            <dd className="tabular text-note">
              {c.points} dari {c.max}
            </dd>
            <dd className="col-span-2 grid gap-1">
              <Bar value={(c.points / c.max) * 100} />
              <span className="text-note font-normal text-muted">{c.note}</span>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
