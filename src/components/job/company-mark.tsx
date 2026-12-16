import { normalizeCompany } from "@/lib/company";
import { cn } from "@/lib/utils";

/** Inisial perusahaan: sumber lowongan tidak menyertakan logo. */
export function CompanyMark({ name, className }: { name: string; className?: string }) {
  const words = normalizeCompany(name).split(" ").filter(Boolean);
  const initials = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  return (
    <span aria-hidden className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-control bg-neutral-bg text-note font-bold text-neutral", className)}>
      {initials}
    </span>
  );
}
