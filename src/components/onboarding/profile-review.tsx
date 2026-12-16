"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxRow } from "@/components/ui/checkbox";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TagInput } from "@/components/ui/tag-input";
import { useAction } from "@/hooks/use-action";
import { SAVE_TEXT, useAutosave } from "@/hooks/use-autosave";
import { api, ApiError, messageOf } from "@/lib/api";
import { EDUCATION_OPTIONS, type EducationId } from "@/lib/constants/options";
import { SKILL_NAMES } from "@/lib/constants/skills";
import type { EducationItem, ExperienceItem } from "@/lib/cv/types";
import { fieldErrors, profileSchema, type ProfileInput } from "@/lib/validation";

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const NOW = "sekarang";

/** Nilai "2023-04", atau "2023" bila CV hanya menyebut tahun. */
function MonthField({ label, value, onChange, year }: { label: string; value: string; onChange: (v: string) => void; year: number }) {
  const [y = "", m = ""] = value === NOW ? [] : value.split("-");
  const update = (nextYear: string, nextMonth: string) => onChange(nextYear ? (nextMonth ? `${nextYear}-${nextMonth}` : nextYear) : "");
  return (
    <FieldGroup label={label}>
      <div className="grid grid-cols-[3fr_2fr] gap-2">
        <Select aria-label={`${label}, bulan`} value={m} disabled={!y} onChange={(e) => update(y, e.target.value)}>
          <option value="">Bulan</option>
          {MONTHS.map((name, i) => (
            <option key={name} value={String(i + 1).padStart(2, "0")}>
              {name}
            </option>
          ))}
        </Select>
        <Select aria-label={`${label}, tahun`} value={y} onChange={(e) => update(e.target.value, m)}>
          <option value="">Tahun</option>
          {Array.from({ length: 60 }, (_, i) => String(year - i)).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
      </div>
    </FieldGroup>
  );
}

const newExperience: ExperienceItem = { title: "", company: "", start: "", end: "", description: "" };
const newEducation: EducationItem = { institution: "", major: "", level: null, year: "" };

type Props = {
  initial: ProfileInput;
  currentYear: number;
  submitLabel: string;
  /** Onboarding: simpan draf otomatis. */
  autosave?: boolean;
  onSaved?: () => void;
};

/** F-15: pengguna memeriksa dan mengoreksi hasil baca CV sebelum dipakai. */
export function ProfileReview({ initial, currentYear, submitLabel, autosave = false, onSaved }: Props) {
  const { run, busy } = useAction();
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saveState = useAutosave(value, autosave, (v) => api("/api/profile?draf=1", "PATCH", v));
  const set = (patch: Partial<ProfileInput>) => setValue((v) => ({ ...v, ...patch }));

  const editItem = <T,>(list: T[], index: number, patch: Partial<T>) => list.map((item, i) => (i === index ? { ...item, ...patch } : item));
  const without = <T,>(list: T[], index: number) => list.filter((_, i) => i !== index);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = {
      ...value,
      experiences: value.experiences.filter((e) => e.title.trim() || e.company.trim()),
      educations: value.educations.filter((e) => e.institution.trim() || e.level),
    };
    const parsed = profileSchema.safeParse(clean);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-profil] [aria-invalid=true]")?.focus());
      return;
    }
    setErrors({});
    const ok = await run("simpan", () => api("/api/profile", "PATCH", parsed.data), {
      success: autosave ? undefined : "Profil tersimpan. Rekomendasi sedang dihitung ulang.",
      onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { _: messageOf(e) }),
    });
    if (ok) onSaved?.();
  };

  return (
    <form data-profil onSubmit={submit} noValidate className="grid gap-8">
      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Nama lengkap" error={errors.fullName}>
          {(c) => <Input {...c} autoComplete="name" value={value.fullName} onChange={(e) => set({ fullName: e.target.value })} />}
        </Field>
        <Field label="Email untuk lamaran" error={errors.email}>
          {(c) => <Input {...c} type="email" autoComplete="email" value={value.email} onChange={(e) => set({ email: e.target.value })} />}
        </Field>
        <Field label="Nomor telepon" error={errors.phone}>
          {(c) => <Input {...c} type="tel" autoComplete="tel" value={value.phone} onChange={(e) => set({ phone: e.target.value })} />}
        </Field>
        <Field label="Kota tempat tinggal" error={errors.city}>
          {(c) => <Input {...c} autoComplete="address-level2" value={value.city} onChange={(e) => set({ city: e.target.value })} />}
        </Field>
        <Field label="Keahlian" hint="Ketik lalu tekan Enter. Keahlian punya bobot terbesar di skor kecocokan." error={errors.skills} className="md:col-span-2">
          {(c) => <TagInput {...c} value={value.skills} onChange={(skills) => set({ skills })} options={SKILL_NAMES} allowCustom max={60} placeholder="Misalnya React" />}
        </Field>
        <Field label="Ringkasan" hint="Dua atau tiga kalimat tentang Anda. Dipakai untuk menyusun surat lamaran." error={errors.summary} className="md:col-span-2">
          {(c) => <Textarea {...c} rows={3} maxLength={800} value={value.summary} onChange={(e) => set({ summary: e.target.value })} />}
        </Field>
      </div>

      <section className="grid gap-4">
        <h3 className="text-section">Pengalaman kerja</h3>
        {value.experiences.length === 0 && <p className="text-muted">Belum ada. Lulusan baru bisa melewati bagian ini.</p>}
        {value.experiences.map((item, i) => {
          const edit = (patch: Partial<ExperienceItem>) => set({ experiences: editItem(value.experiences, i, patch) });
          const current = item.end === NOW;
          return (
            <fieldset key={i} className="grid gap-4 rounded-panel border p-4 md:grid-cols-2">
              <legend className="sr-only">Pengalaman {i + 1}</legend>
              <Field label="Posisi">{(c) => <Input {...c} value={item.title} onChange={(e) => edit({ title: e.target.value })} />}</Field>
              <Field label="Perusahaan">{(c) => <Input {...c} value={item.company} onChange={(e) => edit({ company: e.target.value })} />}</Field>
              <MonthField label="Mulai" value={item.start} year={currentYear} onChange={(start) => edit({ start })} />
              <div>
                {!current && <MonthField label="Selesai" value={item.end} year={currentYear} onChange={(end) => edit({ end })} />}
                <CheckboxRow className={current ? "md:mt-6" : "mt-1"} checked={current} onChange={(e) => edit({ end: e.target.checked ? NOW : "" })}>
                  Masih bekerja di sini
                </CheckboxRow>
              </div>
              <Field label="Tugas dan hasil kerja" className="md:col-span-2">
                {(c) => <Textarea {...c} rows={3} maxLength={2000} value={item.description} onChange={(e) => edit({ description: e.target.value })} />}
              </Field>
              <Button variant="ghost" className="justify-self-start text-danger md:col-span-2" onClick={() => set({ experiences: without(value.experiences, i) })}>
                <Trash2 aria-hidden />
                Hapus pengalaman
              </Button>
            </fieldset>
          );
        })}
        {errors.experiences && <FieldError>{errors.experiences}</FieldError>}
        <Button variant="secondary" className="justify-self-start" disabled={value.experiences.length >= 15} onClick={() => set({ experiences: [...value.experiences, newExperience] })}>
          <Plus aria-hidden />
          Tambah pengalaman
        </Button>
      </section>

      <section className="grid gap-4">
        <h3 className="text-section">Pendidikan</h3>
        {value.educations.map((item, i) => {
          const edit = (patch: Partial<EducationItem>) => set({ educations: editItem(value.educations, i, patch) });
          return (
            <fieldset key={i} className="grid gap-4 rounded-panel border p-4 md:grid-cols-2">
              <legend className="sr-only">Pendidikan {i + 1}</legend>
              <Field label="Sekolah atau kampus">{(c) => <Input {...c} value={item.institution} onChange={(e) => edit({ institution: e.target.value })} />}</Field>
              <Field label="Jurusan">{(c) => <Input {...c} value={item.major} onChange={(e) => edit({ major: e.target.value })} />}</Field>
              <Field label="Jenjang">
                {(c) => (
                  <Select {...c} value={item.level ?? ""} onChange={(e) => edit({ level: (e.target.value || null) as EducationId | null })}>
                    <option value="">Pilih jenjang</option>
                    {EDUCATION_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Tahun lulus">{(c) => <Input {...c} inputMode="numeric" maxLength={20} value={item.year} onChange={(e) => edit({ year: e.target.value })} />}</Field>
              <Button variant="ghost" className="justify-self-start text-danger md:col-span-2" onClick={() => set({ educations: without(value.educations, i) })}>
                <Trash2 aria-hidden />
                Hapus pendidikan
              </Button>
            </fieldset>
          );
        })}
        {errors.educations && <FieldError>{errors.educations}</FieldError>}
        <Button variant="secondary" className="justify-self-start" disabled={value.educations.length >= 8} onClick={() => set({ educations: [...value.educations, newEducation] })}>
          <Plus aria-hidden />
          Tambah pendidikan
        </Button>
      </section>

      <div className="flex flex-wrap items-center gap-4 border-t pt-5">
        <Button type="submit" size="lg" busy={busy("simpan")}>
          {submitLabel}
        </Button>
        {autosave && (
          <p role="status" className="text-note text-muted">
            {SAVE_TEXT[saveState]}
          </p>
        )}
        {errors._ && <FieldError>{errors._}</FieldError>}
      </div>
    </form>
  );
}
