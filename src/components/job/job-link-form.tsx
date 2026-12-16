"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api, ApiError, messageOf } from "@/lib/api";
import { WORK_MODE_OPTIONS } from "@/lib/constants/options";
import { fieldErrors, jobLinkSchema } from "@/lib/validation";

/** Pengguna menempel sendiri isi lowongan: sistem tidak membuka atau mengambil halaman tautannya. */
export function JobLinkForm({ url }: { url: string }) {
  const { run, busy, router } = useAction();
  const [value, setValue] = useState({ url, title: "", company: "", location: "", workMode: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof value>) => setValue((v) => ({ ...v, ...patch }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = jobLinkSchema.safeParse({ ...value, url: value.url.trim(), workMode: value.workMode || null });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    const created = await run("tambah", () => api<{ jobId: string }>("/api/jobs/links", "POST", parsed.data), {
      refresh: false,
      onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { _: messageOf(e) }),
    });
    if (created) router.push(`/lowongan/${created.jobId}`);
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-5 md:grid-cols-2">
      <Field label="Tautan lowongan" error={errors.url} className="md:col-span-2">
        {(c) => <Input {...c} type="url" inputMode="url" placeholder="https://" value={value.url} onChange={(e) => set({ url: e.target.value })} />}
      </Field>
      <Field label="Posisi" error={errors.title}>{(c) => <Input {...c} value={value.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
      <Field label="Perusahaan" error={errors.company}>{(c) => <Input {...c} value={value.company} onChange={(e) => set({ company: e.target.value })} />}</Field>
      <Field label="Kota" error={errors.location}>{(c) => <Input {...c} value={value.location} onChange={(e) => set({ location: e.target.value })} />}</Field>
      <Field label="Mode kerja">
        {(c) => (
          <Select {...c} value={value.workMode} onChange={(e) => set({ workMode: e.target.value })}>
            <option value="">Tidak disebutkan</option>
            {WORK_MODE_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Deskripsi lowongan" hint="Salin dari halaman lowongan, termasuk syarat dan gajinya." error={errors.description} className="md:col-span-2">
        {(c) => <Textarea {...c} rows={10} maxLength={12000} value={value.description} onChange={(e) => set({ description: e.target.value })} />}
      </Field>
      <div className="flex flex-wrap items-center gap-4 md:col-span-2">
        <Button type="submit" size="lg" busy={busy("tambah")}>
          Cocokkan lowongan
        </Button>
        {errors._ && <FieldError>{errors._}</FieldError>}
      </div>
    </form>
  );
}
