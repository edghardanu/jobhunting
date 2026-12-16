"use client";
import { BriefcaseBusiness, House, Route, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: House },
  { href: "/lowongan", label: "Lowongan", icon: BriefcaseBusiness },
  { href: "/lamaran", label: "Lamaran", icon: Route },
  { href: "/pengaturan", label: "Atur", icon: SlidersHorizontal },
];

function Links({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex md:grid md:gap-1">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || Boolean(pathname?.startsWith(`${href}/`));
        return (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 text-tiny transition-colors duration-150 -outline-offset-2 md:rounded-control md:py-2",
                active ? "text-primary md:bg-info-bg" : "text-muted hover:text-text md:hover:bg-hover",
              )}
            >
              <Icon aria-hidden className="size-5" strokeWidth={active ? 2.5 : 2} />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export const NavFallback = () => <Links pathname={null} />;

/** Navigasi utama: rel kiri di tablet dan desktop, bilah bawah di ponsel. */
export function NavLinks() {
  return <Links pathname={usePathname()} />;
}

/** Detail lowongan mengisi layar penuh di ponsel: bilah navigasi memberi tempat untuk tombol aksi. */
export function BottomNav() {
  const pathname = usePathname();
  if (/^\/lowongan\/(?!tambah$)[^/]+$/.test(pathname)) return null;
  return (
    <nav aria-label="Utama" className="fixed inset-x-0 bottom-0 z-30 border-t bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <Links pathname={pathname} />
    </nav>
  );
}
