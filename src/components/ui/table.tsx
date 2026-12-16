import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Tabel padat untuk admin. Bisa digulir mendatar di layar sempit. */
export const Table = ({ className, label, ...props }: ComponentProps<"table"> & { label: string }) => (
  <div role="region" aria-label={label} tabIndex={0} className="panel overflow-x-auto">
    <table className={cn("w-full text-left text-note", className)} {...props} />
  </div>
);
export const Th = ({ className, ...props }: ComponentProps<"th">) => (
  <th scope="col" className={cn("border-b bg-neutral-bg px-3 py-2 font-semibold whitespace-nowrap text-neutral", className)} {...props} />
);
export const Td = ({ className, ...props }: ComponentProps<"td">) => <td className={cn("border-b px-3 py-2.5 align-top [tr:last-child>&]:border-b-0", className)} {...props} />;
