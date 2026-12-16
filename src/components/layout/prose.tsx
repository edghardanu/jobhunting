import type { ReactNode } from "react";

/** Halaman teks panjang: privasi dan ketentuan. */
export function Prose({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-10 md:px-6 [&_h2]:mt-9 [&_h2]:mb-2 [&_h2]:text-section [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
      <h1 className="text-page">{title}</h1>
      <p className="mt-1 text-note text-muted">Berlaku sejak {updated}</p>
      {children}
    </article>
  );
}
