"use client";
import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

type Props = {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** sheet: menempel di bawah layar pada ponsel. */
  layout?: "center" | "sheet";
};

/** Dialog di desktop, bottom sheet di ponsel. */
export function DialogContent({ title, description, children, footer, className, layout = "sheet" }: Props) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 animate-fade-in bg-scrim" />
      <D.Content
        className={cn(
          "fixed z-50 flex max-h-[88dvh] flex-col bg-surface shadow-float focus:outline-none",
          layout === "sheet"
            ? "inset-x-0 bottom-0 animate-sheet rounded-t-panel md:inset-auto md:top-1/2 md:left-1/2 md:w-[min(32rem,calc(100vw-2rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:animate-fade-in md:rounded-panel"
            : "top-1/2 left-1/2 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 animate-fade-in rounded-panel",
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
          <div className="grid gap-1">
            <D.Title className="text-section">{title}</D.Title>
            {description ? (
              <D.Description className="text-note text-muted">{description}</D.Description>
            ) : (
              <D.Description className="sr-only">{title}</D.Description>
            )}
          </div>
          <D.Close className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-mt-2 -mr-3")} aria-label="Tutup">
            <X aria-hidden />
          </D.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex-row md:justify-end">
            {footer}
          </div>
        )}
      </D.Content>
    </D.Portal>
  );
}
