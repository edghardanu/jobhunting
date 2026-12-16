import Link from "next/link";
import { Brand } from "@/components/layout/brand";

export default function FocusLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-3xl items-center px-4 md:px-6">
        <Link href="/" aria-label="LamarOtomatis, halaman utama">
          <Brand />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-16 md:px-6">{children}</main>
    </div>
  );
}
