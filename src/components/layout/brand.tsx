import { cn } from "@/lib/utils";

/** Tanda merek: tiga titik Jalur Lamaran, selesai, berlangsung, dan berikutnya. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 16" aria-hidden className={cn("h-4 w-10 text-primary", className)} fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M12 8h3M24 8h4" strokeLinecap="round" />
      <circle cx="7" cy="8" r="4.75" fill="currentColor" />
      <circle cx="19.5" cy="8" r="4.75" />
      <path d="M19.5 3.25a4.75 4.75 0 0 0 0 9.5Z" fill="currentColor" stroke="none" />
      <circle cx="33" cy="8" r="4.75" strokeDasharray="2.6 2.4" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-[1.0625rem] font-extrabold tracking-tight", className)}>
      <BrandMark />
      LamarOtomatis
    </span>
  );
}
