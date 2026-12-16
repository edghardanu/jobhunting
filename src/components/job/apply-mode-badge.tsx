import { ExternalLink, Mail, Plug } from "lucide-react";
import { APPLY_MODE, type ApplyMode } from "@/lib/constants/status";
import { cn } from "@/lib/utils";

const ICON = { email: Mail, api: Plug, terbantu: ExternalLink };

/** Cara melamar selalu terlihat sebelum tombolnya ditekan (DESIGN 4.2). */
export function ApplyModeBadge({ mode, className }: { mode: ApplyMode; className?: string }) {
  const Icon = ICON[mode];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-note text-muted", className)}>
      <Icon aria-hidden className="size-4 shrink-0" />
      {APPLY_MODE[mode].label}
    </span>
  );
}
