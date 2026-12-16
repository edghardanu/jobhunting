"use client";
import { RefreshCw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { api, ApiError, messageOf } from "@/lib/api";

type Source = { id: string; name: string; permissionRef: string; isEnabled: boolean; syncIntervalMinutes: number; canSync: boolean; locked: boolean };

export function SourceControls({ source }: { source: Source }) {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [permissionRef, setPermission] = useState(source.permissionRef);
  const [hours, setHours] = useState(String(source.syncIntervalMinutes / 60));
  const [error, setError] = useState<string>();

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    const ok = await run(
      "simpan",
      () => api(`/api/admin/sources/${source.id}`, "PATCH", { permissionRef, syncIntervalMinutes: Math.round(Number(hours) * 60) }),
      { success: "Sumber tersimpan.", onError: (e) => setError(messageOf(e)) },
    );
    if (ok) setOpen(false);
  };

  return (
    <div className="flex items-center justify-end gap-2">
      {source.canSync && source.isEnabled && (
        <Button variant="ghost" size="icon" aria-label={`Tarik sekarang dari ${source.name}`} busy={busy("tarik")} onClick={() => run("tarik", () => api(`/api/admin/sources/${source.id}/sync`, "POST"), { success: "Masuk antrean tarik." })}>
          {!busy("tarik") && <RefreshCw aria-hidden />}
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost">Sunting</Button>
        </DialogTrigger>
        <DialogContent title={source.name} description="Catatan izin wajib ada sebelum sumber bisa diaktifkan.">
          <form onSubmit={save} className="grid gap-4">
            <Field label="Catatan izin" hint="Nomor perjanjian, tautan ketentuan, atau bukti persetujuan.">
              {(c) => <Input {...c} value={permissionRef} onChange={(e) => setPermission(e.target.value)} />}
            </Field>
            {source.canSync && (
              <Field label="Jarak penarikan (jam)" className="max-w-40">
                {(c) => <Input {...c} type="number" min={1} max={168} value={hours} onChange={(e) => setHours(e.target.value)} />}
              </Field>
            )}
            {error && <FieldError>{error}</FieldError>}
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="secondary">Batal</Button>
              </DialogClose>
              <Button type="submit" busy={busy("simpan")}>
                Simpan
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <Switch
        aria-label={`Aktifkan ${source.name}`}
        checked={source.isEnabled}
        disabled={source.locked || busy("aktif")}
        onCheckedChange={(isEnabled) => run("aktif", () => api(`/api/admin/sources/${source.id}`, "PATCH", { isEnabled }), { success: isEnabled ? "Sumber aktif." : "Sumber dimatikan. Lowongannya tidak lagi ditampilkan." })}
      />
    </div>
  );
}

const EMPTY = { name: "", company: "", format: "json", target: "", permissionRef: "" };

export function AddFeedButton() {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof EMPTY>) => setValue((v) => ({ ...v, ...patch }));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const ok = await run("tambah", () => api("/api/admin/sources", "POST", value), {
      success: "Feed ditambahkan dan masuk antrean tarik.",
      onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { _: messageOf(e) }),
    });
    if (!ok) return;
    setValue(EMPTY);
    setErrors({});
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Tambah feed perusahaan</Button>
      </DialogTrigger>
      <DialogContent title="Tambah feed perusahaan" description="Hanya feed yang pemiliknya sudah memberi izin.">
        <form onSubmit={save} noValidate className="grid gap-4">
          <Field label="Nama sumber" error={errors.name}>{(c) => <Input {...c} value={value.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
          <Field label="Nama perusahaan" hint="Dipakai untuk Greenhouse dan Lever, yang tidak menyertakannya.">{(c) => <Input {...c} value={value.company} onChange={(e) => set({ company: e.target.value })} />}</Field>
          <Field label="Format">
            {(c) => (
              <Select {...c} value={value.format} onChange={(e) => set({ format: e.target.value })}>
                <option value="json">Feed JSON</option>
                <option value="greenhouse">Greenhouse Job Board API</option>
                <option value="lever">Lever Postings API</option>
              </Select>
            )}
          </Field>
          <Field label={value.format === "json" ? "URL feed" : "Nama board"} error={errors.target}>{(c) => <Input {...c} value={value.target} onChange={(e) => set({ target: e.target.value })} />}</Field>
          <Field label="Catatan izin" hint="Nomor perjanjian, tautan ketentuan, atau bukti persetujuan." error={errors.permissionRef}>{(c) => <Input {...c} value={value.permissionRef} onChange={(e) => set({ permissionRef: e.target.value })} />}</Field>
          {errors._ && <FieldError>{errors._}</FieldError>}
          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button type="submit" busy={busy("tambah")}>
              Tambah feed
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
