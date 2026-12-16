import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const controlClass =
  "w-full rounded-control border border-line-strong bg-surface px-3 text-body text-text transition-colors duration-150 hover:border-muted focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 aria-invalid:border-danger disabled:opacity-60";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlClass, "h-11", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(controlClass, "min-h-28 py-2.5", className)} {...props} />;
}
