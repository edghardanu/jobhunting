"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { canTransition, STATUS_LABEL, type ApplicationStatus } from "@/lib/constants/status";

const CHOICES = ["diproses", "diterima", "ditolak"] as const;
type Choice = (typeof CHOICES)[number];

/** Pembaruan oleh pengguna, untuk mode terbantu atau kabar di luar sistem. */
export function StatusUpdate({ id, status }: { id: string; status: ApplicationStatus }) {
  const { run, busy } = useAction();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  const choices = CHOICES.filter((c) => canTransition(status, c));
  if (!choices.length) return null;

  const save = async () => {
    const ok = await run("status", () => api(`/api/applications/${id}`, "PATCH", { action: "status", status: choice, note }), {
      success: "Status diperbarui.",
    });
    if (!ok) return;
    setChoice(null);
    setNote("");
  };

  return (
    <div className="flex flex-wrap gap-2">
      {choices.map((c) => (
        <Button key={c} variant="secondary" onClick={() => setChoice(c)}>
          {STATUS_LABEL[c]}
        </Button>
      ))}
      <Dialog open={choice !== null} onOpenChange={(open) => !open && setChoice(null)}>
        <DialogContent
          title={`Tandai ${choice ? STATUS_LABEL[choice].toLowerCase() : ""}`}
          description="Perubahan ini tercatat di Jalur Lamaran sebagai diisi sendiri."
          footer={
            <>
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button onClick={save} busy={busy("status")}>
                Simpan status
              </Button>
            </>
          }
        >
          <Field label="Keterangan (opsional)" hint="Misalnya jadwal wawancara atau alasan dari perusahaan.">
            {(control) => <Input {...control} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />}
          </Field>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Balasan yang klasifikasinya ragu, atau "diterima" yang selalu dikonfirmasi pengguna. */
export function ReplyQuestion({ eventId, status, suggested }: { eventId: string; status: ApplicationStatus; suggested?: ApplicationStatus }) {
  const { run, busy } = useAction();
  const answer = (value: Choice | null) => () =>
    run(value ?? "tetap", () => api(`/api/replies/${eventId}`, "POST", { answer: value }), {
      success: value ? `Status diperbarui: ${STATUS_LABEL[value].toLowerCase()}.` : "Status tidak diubah.",
    });
  return (
    <div className="flex flex-wrap gap-2">
      {CHOICES.filter((c) => canTransition(status, c)).map((c) => (
        <Button key={c} variant={c === suggested ? "primary" : "secondary"} busy={busy(c)} onClick={answer(c)}>
          {c === suggested ? `Ya, ${STATUS_LABEL[c].toLowerCase()}` : STATUS_LABEL[c]}
        </Button>
      ))}
      <Button variant="ghost" busy={busy("tetap")} onClick={answer(null)}>
        Belum ada perubahan
      </Button>
    </div>
  );
}
