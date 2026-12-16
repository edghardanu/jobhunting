import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Kotak centang dengan label yang bisa diketuk seluruhnya. */
export function CheckboxRow({ children, className, ...props }: Omit<ComponentProps<"input">, "type"> & { children: ReactNode }) {
  return (
    <label className={cn("flex min-h-11 items-start gap-3 py-2.5 text-body leading-6 md:min-h-0 md:py-1.5", className)}>
      <span className="relative mt-0.5 inline-flex size-5 shrink-0">
        <input
          type="checkbox"
          className="peer size-5 appearance-none rounded-[5px] border border-line-strong bg-surface transition-colors duration-150 checked:border-primary checked:bg-primary"
          {...props}
        />
        <Check aria-hidden strokeWidth={3} className="pointer-events-none absolute inset-0 m-auto size-3.5 text-on-primary opacity-0 peer-checked:opacity-100" />
      </span>
      <span>{children}</span>
    </label>
  );
}
