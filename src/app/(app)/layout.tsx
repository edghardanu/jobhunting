import Link from "next/link";
import { Suspense } from "react";
import { BrandMark } from "@/components/layout/brand";
import { BottomNav, NavFallback, NavLinks } from "@/components/layout/nav-links";
import { PauseButton } from "@/components/layout/pause-button";
import { getSessionUser } from "@/lib/auth/session";
import { getShellState } from "@/lib/queries";

async function RailFooter() {
  const user = await getSessionUser();
  if (!user) return null;
  const { paused } = await getShellState(user.id);
  return (
    <div className="grid gap-2">
      {user.isAdmin && (
        <Link href="/admin" className="inline-flex min-h-11 items-center justify-center rounded-control text-tiny text-muted hover:bg-hover hover:text-text">
          Admin
        </Link>
      )}
      {user.onboardedAt && <PauseButton paused={paused} stacked />}
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#isi" className="sr-only z-50 rounded-control bg-surface px-4 py-3 font-semibold text-primary shadow-float focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Langsung ke isi
      </a>
      <div className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col border-r bg-surface px-2 py-4 md:flex">
        <Link href="/dashboard" aria-label="LamarOtomatis, beranda" className="mx-auto mb-5 inline-flex h-10 items-center rounded-control px-2">
          <BrandMark />
        </Link>
        <nav aria-label="Utama" className="flex-1">
          <Suspense fallback={<NavFallback />}>
            <NavLinks />
          </Suspense>
        </nav>
        <Suspense fallback={null}>
          <RailFooter />
        </Suspense>
      </div>
      <main id="isi" tabIndex={-1} className="pb-20 focus:outline-none md:pb-0 md:pl-24">
        {children}
      </main>
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
    </>
  );
}
