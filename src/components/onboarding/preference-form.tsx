"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented, ToggleChips } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { TagInput } from "@/components/ui/tag-input";
import { useAction } from "@/hooks/use-action";
import { SAVE_TEXT, useAutosave } from "@/hooks/use-autosave";
import { api, ApiError, messageOf } from "@/lib/api";
import { CITY_NAMES } from "@/lib/constants/cities";
import {
  EDUCATION_OPTIONS,
  EXPERIENCE_OPTIONS,
  JOB_TYPE_OPTIONS,
  MAX_CITIES,
  MAX_POSITIONS,
  WORK_MODE_OPTIONS,
  type EducationId,
} from "@/lib/constants/options";
import { POSITIONS } from "@/lib/constants/positions";
import { formatRupiah } from "@/lib/format";
import { fieldErrors, preferenceSchema, type PreferenceInput } from "@/lib/validation";

const POSITION_NAMES = POSITIONS.map((p) => p.label);
const SALARY_LIMIT = 50_000_000;
const SALARY_STEP = 500_000;

const toNumber = (text: string) => Number(text.replace(/\D/g, "").slice(0, 10)) || 0;

type RupiahProps = { id: string; value: number; onChange: (v: number) => void; "aria-describedby"?: string; "aria-invalid"?: true };
function RupiahInput({ value, onChange, ...props }: RupiahProps) {
  return (
    <div className="relative">
      <span aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted">
        Rp
      </span>
      <Input
        {...props}
        inputMode="numeric"
        autoComplete="off"
        className="tabular pl-10"
        placeholder="0"
        value={value ? value.toLocaleString("id-ID") : ""}
        onChange={(e) => onChange(toNumber(e.target.value))}
      />
    </div>
  );
}

type Props = { initial: PreferenceInput; submitLabel: string; autosave?: boolean; onSaved?: () => void };

/** Formulir preferensi F-20 sampai F-26. */
export function PreferenceForm({ initial, submitLabel, autosave = false, onSaved }: Props) {
  const { run, busy } = useAction();
  const [value, setValue] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saveState = useAutosave(value, autosave, (v) => api("/api/preferences?draf=1", "PUT", v));
  const set = (patch: Partial<PreferenceInput>) => {
    setValue((v) => ({ ...v, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => !(key in patch))));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = preferenceSchema.safeParse(value);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-preferensi] [role=alert]")?.scrollIntoView({ block: "center" }));
      return;
    }
    setErrors({});
    const ok = await run("simpan", () => api("/api/preferences", "PUT", parsed.data), {
      success: autosave ? undefined : "Preferensi tersimpan. Rekomendasi sedang dihitung ulang.",
      onError: (e) => setErrors(e instanceof ApiError && Object.keys(e.fields).length ? e.fields : { _: messageOf(e) }),
    });
    if (ok) onSaved?.();
  };

  const clamp = (v: number) => Math.min(v, SALARY_LIMIT);

  return (
    <form data-preferensi onSubmit={submit} noValidate className="grid gap-8">
      <Field label="Minat pekerjaan" hint={`Pilih 1 sampai ${MAX_POSITIONS} posisi. Tulis sendiri bila tidak ada di daftar.`} error={errors.jobTitles}>
        {(c) => (
          <TagInput {...c} value={value.jobTitles} onChange={(jobTitles) => set({ jobTitles })} options={POSITION_NAMES} allowCustom max={MAX_POSITIONS} placeholder="Misalnya Frontend Developer" />
        )}
      </Field>

      <FieldGroup label="Range gaji per bulan" hint="Lowongan di bawah range ini mendapat skor lebih rendah. Yang tidak mencantumkan gaji tetap ditampilkan.">
        <div className="mt-1 grid gap-x-4 gap-y-3 sm:grid-cols-2">
          <Field label="Minimum" error={errors.salaryMin}>
            {(c) => <RupiahInput {...c} value={value.salaryMin} onChange={(salaryMin) => set({ salaryMin })} />}
          </Field>
          <Field label="Maksimum" error={errors.salaryMax}>
            {(c) => <RupiahInput {...c} value={value.salaryMax} onChange={(salaryMax) => set({ salaryMax })} />}
          </Field>
        </div>
        <Slider
          value={[clamp(Math.min(value.salaryMin, value.salaryMax)), clamp(Math.max(value.salaryMin, value.salaryMax))]}
          onChange={([salaryMin, salaryMax]) => set({ salaryMin, salaryMax })}
          min={0}
          max={SALARY_LIMIT}
          step={SALARY_STEP}
          labels={["Gaji minimum", "Gaji maksimum"]}
          format={formatRupiah}
        />
      </FieldGroup>

      <div className="grid gap-5">
        <Field label="Lokasi" hint={`Hingga ${MAX_CITIES} kota. Jakarta mencakup seluruh wilayahnya.`} error={errors.locations}>
          {(c) => <TagInput {...c} value={value.locations} onChange={(locations) => set({ locations })} options={CITY_NAMES} max={MAX_CITIES} placeholder="Cari kota" />}
        </Field>
        <FieldGroup label="Mode kerja" error={errors.workModes}>
          <ToggleChips label="Mode kerja" options={WORK_MODE_OPTIONS} value={value.workModes} onChange={(workModes) => set({ workModes })} />
        </FieldGroup>
        <FieldGroup label="Jenis kerja (opsional)" hint="Kosongkan untuk semua jenis.">
          <ToggleChips label="Jenis kerja" options={JOB_TYPE_OPTIONS} value={value.jobTypes} onChange={(jobTypes) => set({ jobTypes })} />
        </FieldGroup>
      </div>

      <div className="grid gap-5">
        <FieldGroup label="Pengalaman saya" hint="Lowongan yang meminta pengalaman lebih tinggi dari ini tidak ditampilkan.">
          <Segmented label="Pengalaman saya" options={EXPERIENCE_OPTIONS} value={value.minExperience} onChange={(minExperience) => set({ minExperience })} />
        </FieldGroup>
        <Field label="Pendidikan terakhir saya" hint="Lowongan yang meminta jenjang lebih tinggi dari ini tidak ditampilkan." className="sm:max-w-xs">
          {(c) => (
            <Select {...c} value={value.minEducation} onChange={(e) => set({ minEducation: e.target.value as EducationId })}>
              {EDUCATION_OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <Field label="Perusahaan yang dihindari (opsional)" hint="Misalnya tempat kerja Anda saat ini. Ketik nama lalu tekan Enter." error={errors.companyBlacklist}>
        {(c) => <TagInput {...c} value={value.companyBlacklist} onChange={(companyBlacklist) => set({ companyBlacklist })} allowCustom max={50} placeholder="Nama perusahaan" />}
      </Field>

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
