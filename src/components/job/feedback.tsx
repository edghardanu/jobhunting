"use client";
import { Flag, ThumbsDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { FEEDBACK_REASONS, REPORT_REASONS } from "@/lib/constants/options";

type ReasonListProps<T extends string> = {
  name: string;
  options: readonly { id: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

function ReasonList<T extends string>({ name, options, value, onChange }: ReasonListProps<T>) {
  return (
    <fieldset className="grid">
      <legend className="sr-only">Pilih alasan</legend>
      {options.map((o) => (
        <label key={o.id} className="flex min-h-11 items-center gap-3 text-body">
          <input
            type="radio"
            name={name}
            value={o.id}
            checked={value === o.id}
            onChange={() => onChange(o.id)}
            className="size-5 accent-primary"
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

/** "Tidak relevan": alasannya mengubah bobot skor pengguna ini (PRD 5.4). */
export function NotRelevantButton({ matchId, onDone }: { matchId: string; onDone?: () => void }) {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof FEEDBACK_REASONS)[number]["id"] | null>(null);

  const submit = async () => {
    const ok = await run("kirim", () => api(`/api/matches/${matchId}`, "PATCH", { action: "tidak_relevan", reason }), {
      success: "Tersimpan. Skor berikutnya menyesuaikan.",
    });
    if (!ok) return;
    setOpen(false);
    onDone?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-muted">
          <ThumbsDown aria-hidden />
          Tidak relevan
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Apa yang tidak cocok?"
        description="Jawaban Anda mengatur ulang bobot skor untuk rekomendasi berikutnya."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button onClick={submit} disabled={!reason} busy={busy("kirim")}>
              Sembunyikan lowongan
            </Button>
          </>
        }
      >
        <ReasonList name="alasan" options={FEEDBACK_REASONS} value={reason} onChange={setReason} />
      </DialogContent>
    </Dialog>
  );
}

export function ReportButton({ jobId, onDone }: { jobId: string; onDone?: () => void }) {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<(typeof REPORT_REASONS)[number]["id"] | null>(null);
  const [note, setNote] = useState("");

  const submit = async () => {
    const ok = await run("lapor", () => api(`/api/jobs/${jobId}/report`, "POST", { reason, note }), {
      success: "Laporan terkirim. Admin akan memeriksanya.",
    });
    if (!ok) return;
    setOpen(false);
    onDone?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="text-muted">
          <Flag aria-hidden />
          Laporkan
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Laporkan lowongan"
        description="Jangan pernah membayar atau mengirim data perbankan untuk melamar kerja."
        footer={
          <>
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button variant="destructive" onClick={submit} disabled={!reason} busy={busy("lapor")}>
              Kirim laporan
            </Button>
          </>
        }
      >
        <ReasonList name="laporan" options={REPORT_REASONS} value={reason} onChange={setReason} />
        <Field label="Keterangan (opsional)" className="mt-3">
          {(control) => <Textarea {...control} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />}
        </Field>
      </DialogContent>
    </Dialog>
  );
}
