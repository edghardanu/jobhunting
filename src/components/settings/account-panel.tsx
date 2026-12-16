"use client";
import { Download, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { authClient } from "@/lib/auth/client";
import { TIMEZONE_OPTIONS } from "@/lib/constants/options";
import { ToggleRow } from "./automation-form";

/** Menggulir ke bagian yang dituju tautan bot, misalnya /pengaturan#telegram. */
export function ScrollToHash() {
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return null;
}

export function TimezoneSelect({ value }: { value: string }) {
  const { run, busy } = useAction();
  return (
    <Field label="Zona waktu" hint="Dipakai untuk jam tenang dan batas harian." className="max-w-xs">
      {(c) => (
        <Select {...c} value={value} disabled={busy("zona")} onChange={(e) => run("zona", () => api("/api/account", "PATCH", { timezone: e.target.value }), { success: "Zona waktu tersimpan." })}>
          {TIMEZONE_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

export function PrivacyPanel({ aiAllowed }: { aiAllowed: boolean }) {
  const { run, busy } = useAction();
  const [deleting, setDeleting] = useState(false);
  const [confirm, setConfirm] = useState("");

  const signOut = async () => {
    await authClient.signOut();
    window.location.assign("/");
  };
  const remove = async () => {
    const ok = await run("hapus", () => api("/api/account", "DELETE", { confirm }), { refresh: false });
    if (ok) window.location.assign("/");
  };

  return (
    <div className="grid gap-6">
      <ToggleRow
        title="Bantuan AI"
        text="Mengirim isi CV, deskripsi lowongan, dan balasan perusahaan ke penyedia AI. Bila dimatikan, kami memakai pembaca otomatis dan templat."
        checked={aiAllowed}
        busy={busy("ai")}
        onChange={(granted) => run("ai", () => api("/api/consents", "POST", { type: "pemrosesan_ai", granted }), { success: granted ? "Bantuan AI aktif." : "Bantuan AI dimatikan." })}
      />
      <div className="flex flex-wrap gap-3 border-t pt-5">
        <Button asChild variant="secondary">
          <a href="/api/account/export" download>
            <Download aria-hidden />
            Unduh data saya
          </a>
        </Button>
        <Button variant="secondary" onClick={signOut}>
          <LogOut aria-hidden />
          Keluar
        </Button>
      </div>
      <div className="grid justify-items-start gap-3 border-t pt-5">
        <div>
          <p className="text-item">Hapus akun</p>
          <p className="text-note text-muted">Profil, CV, preferensi, dan riwayat lamaran dihapus permanen. Email yang sudah sampai ke perusahaan tidak bisa ditarik.</p>
        </div>
        <Button variant="ghost" className="-ml-4 text-danger" onClick={() => setDeleting(true)}>
          Hapus akun saya
        </Button>
      </div>
      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent
          title="Hapus akun?"
          description="Tindakan ini tidak bisa dibatalkan. Unduh data Anda dulu bila masih diperlukan."
          footer={
            <>
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button variant="destructive" disabled={confirm.trim().toUpperCase() !== "HAPUS"} busy={busy("hapus")} onClick={remove}>
                Hapus permanen
              </Button>
            </>
          }
        >
          <Field label="Ketik HAPUS untuk mengonfirmasi">{(c) => <Input {...c} autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
        </DialogContent>
      </Dialog>
    </div>
  );
}
