import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="mb-2 -ml-2 inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-note text-muted hover:text-text">
      <ArrowLeft aria-hidden className="size-4" />
      {children}
    </Link>
  );
}
