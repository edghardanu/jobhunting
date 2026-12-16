import { cn } from "@/lib/utils";

export const Skeleton = ({ className }: { className?: string }) => (
  <div aria-hidden className={cn("h-4 animate-skeleton rounded-control bg-neutral-bg", className)} />
);

/** Pembungkus skeleton yang memberi tahu pembaca layar bahwa isi sedang dimuat. */
export const Loading = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div role="status" className={className}>
    <span className="sr-only">Memuat</span>
    {children}
  </div>
);
