import { Info, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONE = {
  info: "bg-info-bg text-info",
  progress: "bg-progress-bg text-progress",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-neutral-bg text-neutral",
} as const;

type Props = { tone?: keyof typeof TONE; title?: ReactNode; children?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string };

/** Pemberitahuan sebaris di dalam halaman. */
export function Notice({ tone = "info", title, children, action, icon, className }: Props) {
  const Icon = tone === "danger" || tone === "progress" ? TriangleAlert : Info;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-panel px-4 py-3", TONE[tone], className)}>
      <div className="flex min-w-56 flex-1 gap-3">
        <span className="mt-0.5 shrink-0 [&_svg]:size-5">{icon ?? <Icon aria-hidden />}</span>
        <div className="min-w-0 text-note">
          {title && <p className="font-bold">{title}</p>}
          {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
        </div>
      </div>
      {action}
    </div>
  );
}
