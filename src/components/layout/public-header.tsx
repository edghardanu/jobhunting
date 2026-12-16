import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";
import { Brand } from "./brand";

async function SessionAction() {
  const user = await getSessionUser();
  if (!user) return <GuestActions />;
  return (
    <Button asChild>
      <Link href="/dashboard">Buka beranda</Link>
    </Button>
  );
}

const GuestActions = () => (
  <>
    <Button asChild variant="ghost">
      <Link href="/masuk">Masuk</Link>
    </Button>
    <Button asChild className="hidden sm:inline-flex">
      <Link href="/#unggah">Unggah CV</Link>
    </Button>
  </>
);

export function PublicHeader() {
  return (
    <header className="border-b bg-surface">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 md:px-6 lg:px-8">
        <Link href="/" aria-label="LamarOtomatis, halaman utama">
          <Brand />
        </Link>
        <div className="flex items-center gap-1">
          <Suspense fallback={<GuestActions />}>
            <SessionAction />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="mt-16 border-t">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-8 md:px-6 lg:px-8">
        <Brand className="text-item" />
        <nav aria-label="Informasi" className="flex flex-wrap gap-x-6 text-note text-muted">
          {[
            ["/privasi", "Privasi"],
            ["/ketentuan", "Ketentuan"],
            ["/masuk", "Masuk"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center hover:text-text hover:underline">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
