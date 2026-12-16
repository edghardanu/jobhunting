import { CircleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type ControlProps = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

type Props = {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (control: ControlProps) => ReactNode;
};

/** Label di atas kolom, petunjuk di bawah label, galat di bawah kolom (DESIGN 4.5). */
export function Field({ label, hint, error, className, children }: Props) {
  const id = useId();
  const describedBy = [hint && `${id}-petunjuk`, error && `${id}-galat`].filter(Boolean).join(" ");
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <label htmlFor={id} className="text-note font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-petunjuk`} className="text-note text-muted">
          {hint}
        </p>
      )}
      {children({ id, "aria-describedby": describedBy || undefined, "aria-invalid": error ? true : undefined })}
      {error && <FieldError id={`${id}-galat`}>{error}</FieldError>}
    </div>
  );
}

/** Sama seperti Field, untuk kelompok pilihan (radio, tombol mode, slider). */
export function FieldGroup({ label, hint, error, className, children }: Omit<Props, "children"> & { children: ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-petunjuk`, error && `${id}-galat`].filter(Boolean).join(" ");
  return (
    <fieldset className={cn("grid min-w-0 content-start gap-1.5", className)} aria-describedby={describedBy || undefined}>
      <legend className="mb-1.5 text-note font-semibold">{label}</legend>
      {hint && (
        <p id={`${id}-petunjuk`} className="text-note text-muted">
          {hint}
        </p>
      )}
      {children}
      {error && <FieldError id={`${id}-galat`}>{error}</FieldError>}
    </fieldset>
  );
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-note text-danger">
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  );
}
