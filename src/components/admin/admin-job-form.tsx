"use client";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CheckboxRow } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useAction } from "@/hooks/use-action";
import { api, ApiError, messageOf } from "@/lib/api";
import { EDUCATION_OPTIONS, JOB_TYPE_OPTIONS, WORK_MODE_OPTIONS } from "@/lib/constants/options";
import { adminJobSchema, fieldErrors } from "@/lib/validation";

const EMPTY = {
  title: "", company: "", location: "", description: "", applyEmail: "", url: "", salaryMin: "", salaryMax: "",
  workMode: "", jobType: "", minExperience: "", minEducation: "", expiresInDays: "30", verified: false,
};

const numberOrNull = (text: string) => (text.trim() ? Number(text.replace(/[^\d.]/g, "")) : null);

/** Lowongan dari perusahaan mitra yang dimasukkan admin. */
export function AdminJobButton() {
  const { run, busy } = useAction();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof EMPTY>) => setValue((v) => ({ ...v, ...patch }));
  const text = (key: keyof Omit<typeof EMPTY, "verified">) => ({ value: value[key], onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }) });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = adminJobSchema.safeParse({
      ...value,
      salaryMin: numberOrNull(value.salaryMin.replace(/\./g, "")),
      salaryMax: numberOrNull(value.salaryMax.replace(/\./g, "")),
      minExperience: numberOrNull(value.minExperience),
      workMode: value.workMode || null,
      jobType: value.jobType || null,
      minEducation: value.minEducation || null,
      expiresInDays: Number(value.expiresInDays),
    });
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setErrors({});
    const created = await run("simpan", () => api<{ moderation: string; fraudReasons: string[] }>("/api/admin/jobs", "POST", parsed.data), {
      onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { _: messageOf(e) }),
    });
    if (!created) return;
    if (created.moderation === "diblokir") toast.error(`Lowongan terblokir otomatis: ${created.fraudReasons.join(", ")}. Periksa di Moderasi.`);
    else toast.success("Lowongan tayang dan sedang dicocokkan.");
    setValue(EMPTY);
    setOpen(false);
  };

  const options = (list: readonly { id: string; label: string }[]) => [
    <option key="" value="">
      Tidak disebutkan
    </option>,
    ...list.map((o) => (
      <option key={o.id} value={o.id}>
        {o.label}
      </option>
    )),
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>Tambah lowongan</Button>
      </DialogTrigger>
      <DialogContent title="Tambah lowongan mitra" className="md:w-[min(44rem,calc(100vw-2rem))]">
        <form onSubmit={submit} noValidate className="grid gap-4 md:grid-cols-2">
          <Field label="Posisi" error={errors.title}>{(c) => <Input {...c} {...text("title")} />}</Field>
          <Field label="Perusahaan" error={errors.company}>{(c) => <Input {...c} {...text("company")} />}</Field>
          <Field label="Lokasi">{(c) => <Input {...c} {...text("location")} placeholder="Jakarta Selatan" />}</Field>
          <Field label="Mode kerja">{(c) => <Select {...c} {...text("workMode")}>{options(WORK_MODE_OPTIONS)}</Select>}</Field>
          <Field label="Email lamaran" hint="Diisi bila perusahaan menerima lamaran lewat email." error={errors.applyEmail}>{(c) => <Input {...c} type="email" {...text("applyEmail")} />}</Field>
          <Field label="Tautan situs asal" hint="Diisi bila dilamar di situs perusahaan." error={errors.url}>{(c) => <Input {...c} type="url" {...text("url")} />}</Field>
          <Field label="Gaji minimum (Rp)" error={errors.salaryMin}>{(c) => <Input {...c} inputMode="numeric" {...text("salaryMin")} />}</Field>
          <Field label="Gaji maksimum (Rp)" error={errors.salaryMax}>{(c) => <Input {...c} inputMode="numeric" {...text("salaryMax")} />}</Field>
          <Field label="Minimal pengalaman (tahun)" error={errors.minExperience}>{(c) => <Input {...c} inputMode="decimal" {...text("minExperience")} />}</Field>
          <Field label="Minimal pendidikan">{(c) => <Select {...c} {...text("minEducation")}>{options(EDUCATION_OPTIONS)}</Select>}</Field>
          <Field label="Jenis kerja">{(c) => <Select {...c} {...text("jobType")}>{options(JOB_TYPE_OPTIONS)}</Select>}</Field>
          <Field label="Tayang selama (hari)" error={errors.expiresInDays}>{(c) => <Input {...c} inputMode="numeric" {...text("expiresInDays")} />}</Field>
          <Field label="Deskripsi" error={errors.description} className="md:col-span-2">{(c) => <Textarea {...c} rows={7} maxLength={12000} {...text("description")} />}</Field>
          <div className="md:col-span-2">
            <CheckboxRow checked={value.verified} onChange={(e) => set({ verified: e.target.checked })}>
              Perusahaan sudah diverifikasi dan mengizinkan lowongan ini ditayangkan
            </CheckboxRow>
            {errors.verified && <FieldError>{errors.verified}</FieldError>}
          </div>
          {errors._ && <FieldError>{errors._}</FieldError>}
          <div className="flex justify-end gap-2 md:col-span-2">
            <DialogClose asChild>
              <Button variant="secondary">Batal</Button>
            </DialogClose>
            <Button type="submit" busy={busy("simpan")}>
              Tayangkan
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
