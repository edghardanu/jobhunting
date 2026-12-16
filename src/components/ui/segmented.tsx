"use client";
import { ToggleGroup } from "radix-ui";
import { cn } from "@/lib/utils";

type Option<T extends string> = { id: T; label: string };

const item =
  "inline-flex min-h-11 items-center justify-center border border-line-strong bg-surface px-3.5 text-note font-semibold text-text transition-colors duration-150 hover:bg-hover data-[state=on]:z-10 data-[state=on]:border-primary data-[state=on]:bg-info-bg data-[state=on]:text-info md:min-h-10";

/** Pilihan tersegmentasi, satu nilai. */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: readonly Option<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <ToggleGroup.Root type="single" value={value} onValueChange={(v) => v && onChange(v as T)} aria-label={label} className="flex flex-wrap gap-y-2">
      {options.map((o) => (
        <ToggleGroup.Item key={o.id} value={o.id} className={cn(item, "relative -ml-px flex-1 first:ml-0 first:rounded-l-control last:rounded-r-control")}>
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

/** Tombol nyala-mati yang bisa dipilih lebih dari satu. */
export function ToggleChips<T extends string>({ options, value, onChange, label }: { options: readonly Option<T>[]; value: T[]; onChange: (v: T[]) => void; label: string }) {
  return (
    <ToggleGroup.Root type="multiple" value={value} onValueChange={(v) => onChange(v as T[])} aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <ToggleGroup.Item key={o.id} value={o.id} className={cn(item, "rounded-full")}>
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
