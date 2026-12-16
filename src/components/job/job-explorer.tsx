"use client";
import { ListFilter } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxRow } from "@/components/ui/checkbox";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { api, messageOf } from "@/lib/api";
import { JOB_TYPE_OPTIONS, WORK_MODE_OPTIONS, type JobTypeId, type WorkModeId } from "@/lib/constants/options";
import { APPLY_MODE, type ApplyMode } from "@/lib/constants/status";
import { formatRupiah } from "@/lib/format";
import type { MatchView } from "@/lib/queries";
import { JobDetail, JobDetailSkeleton } from "./job-detail";
import { JobListSkeleton, JobRow } from "./job-row";

type Filters = {
  salary: number;
  cities: string[];
  workModes: WorkModeId[];
  jobTypes: JobTypeId[];
  modes: ApplyMode[];
  savedOnly: boolean;
};
const NO_FILTERS: Filters = { salary: 0, cities: [], workModes: [], jobTypes: [], modes: [], savedOnly: false };
const SALARY_STEP = 500_000;
const SALARY_LIMIT = 30_000_000;

const toggled = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

/** Lowongan yang tidak menyebut datanya tetap tampil: tidak disebutkan bukan berarti tidak cocok. */
function passes({ job, saved }: MatchView, f: Filters) {
  const top = job.salaryMax ?? job.salaryMin;
  if (f.salary && top && top < f.salary) return false;
  if (f.cities.length && job.workMode !== "remote" && !job.cities.some((c) => f.cities.includes(c))) return false;
  if (f.workModes.length && job.workMode && !f.workModes.includes(job.workMode)) return false;
  if (f.jobTypes.length && job.jobType && !f.jobTypes.includes(job.jobType)) return false;
  if (f.modes.length && !f.modes.includes(job.mode)) return false;
  return !f.savedOnly || saved;
}

const countActive = (f: Filters) =>
  Number(f.salary > 0) + f.cities.length + f.workModes.length + f.jobTypes.length + f.modes.length + Number(f.savedOnly);

type ChoiceProps<T extends string> = {
  title: string;
  options: readonly { id: T; label: string }[];
  value: T[];
  onChange: (value: T[]) => void;
};

function Choices<T extends string>({ title, options, value, onChange }: ChoiceProps<T>) {
  return (
    <fieldset className="border-t pt-4">
      <legend className="float-left mb-1 w-full text-note font-bold">{title}</legend>
      <div className="clear-both">
        {options.map((o) => (
          <CheckboxRow key={o.id} checked={value.includes(o.id)} onChange={() => onChange(toggled(value, o.id))}>
            {o.label}
          </CheckboxRow>
        ))}
      </div>
    </fieldset>
  );
}

const MODE_CHOICES = (["email", "terbantu"] as const).map((id) => ({ id, label: APPLY_MODE[id].label }));

function FilterForm({ value, onChange, cities }: { value: Filters; onChange: (f: Filters) => void; cities: string[] }) {
  return (
    <div className="grid gap-4">
      <div>
        <p className="text-note font-bold">Gaji minimal</p>
        <p className="tabular text-note text-muted">{value.salary ? `${formatRupiah(value.salary)} per bulan` : "Semua gaji"}</p>
        <Slider
          value={[value.salary]}
          onChange={([salary]) => onChange({ ...value, salary })}
          min={0}
          max={SALARY_LIMIT}
          step={SALARY_STEP}
          labels={["Gaji minimal"]}
          format={(v) => (v ? formatRupiah(v) : "Semua gaji")}
        />
      </div>
      {cities.length > 0 && (
        <Choices
          title="Lokasi"
          options={cities.map((c) => ({ id: c, label: c }))}
          value={value.cities}
          onChange={(v) => onChange({ ...value, cities: v })}
        />
      )}
      <Choices title="Mode kerja" options={WORK_MODE_OPTIONS} value={value.workModes} onChange={(v) => onChange({ ...value, workModes: v })} />
      <Choices title="Jenis kerja" options={JOB_TYPE_OPTIONS} value={value.jobTypes} onChange={(v) => onChange({ ...value, jobTypes: v })} />
      <Choices title="Cara lamar" options={MODE_CHOICES} value={value.modes as ("email" | "terbantu")[]} onChange={(v) => onChange({ ...value, modes: v })} />
      <div className="border-t pt-3">
        <CheckboxRow checked={value.savedOnly} onChange={() => onChange({ ...value, savedOnly: !value.savedOnly })}>
          Hanya yang disimpan
        </CheckboxRow>
      </div>
    </div>
  );
}

type Detail = { description: string; blockedBy: string | null };

/** Deskripsi dimuat saat lowongan dipilih supaya daftar tetap ringan. */
function useJobDetail(jobId: string | undefined) {
  const [loaded, setLoaded] = useState<Record<string, Detail | { error: string }>>({});
  const known = jobId ? loaded[jobId] : undefined;
  useEffect(() => {
    // Di layar kecil panel detail tidak tampil, jadi tidak perlu dimuat.
    if (!jobId || known || !window.matchMedia("(min-width: 1024px)").matches) return;
    const controller = new AbortController();
    api<Detail>(`/api/jobs/${jobId}`, "GET", undefined, controller.signal)
      .then(({ description, blockedBy }) => setLoaded((all) => ({ ...all, [jobId]: { description, blockedBy } })))
      .catch((error) => {
        if (!controller.signal.aborted) setLoaded((all) => ({ ...all, [jobId]: { error: messageOf(error) } }));
      });
    return () => controller.abort();
  }, [jobId, known]);
  return known;
}

/** Tiga panel di desktop. Di layar kecil: daftar, filter di bottom sheet, dan detail di halaman sendiri. */
export function JobExplorer({ items }: { items: MatchView[] }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [pickedId, setPickedId] = useState<string | null>(null);

  const cities = useMemo(
    () => [...new Set(items.flatMap((i) => i.job.cities))].sort((a, b) => a.localeCompare(b, "id")).slice(0, 12),
    [items],
  );
  const shown = useMemo(() => items.filter((i) => passes(i, filters)), [items, filters]);
  const selected = shown.find((i) => i.job.id === pickedId) ?? shown[0];
  const detail = useJobDetail(selected?.job.id);
  const active = countActive(filters);
  const clear = () => setFilters(NO_FILTERS);

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-3 lg:hidden">
        <p className="text-note text-muted" aria-live="polite">
          {shown.length} lowongan cocok
        </p>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">
              <ListFilter aria-hidden />
              Filter{active > 0 && ` (${active})`}
            </Button>
          </DialogTrigger>
          <DialogContent
            title="Filter lowongan"
            footer={
              <>
                <Button variant="secondary" onClick={clear} disabled={!active}>
                  Hapus filter
                </Button>
                <DialogClose asChild>
                  <Button>Tampilkan {shown.length} lowongan</Button>
                </DialogClose>
              </>
            }
          >
            <FilterForm value={filters} onChange={setFilters} cities={cities} />
          </DialogContent>
        </Dialog>
      </div>

      <div className="panel overflow-hidden lg:grid lg:h-[calc(100dvh-10rem)] lg:min-h-[30rem] lg:grid-cols-[12.5rem_minmax(0,9fr)_minmax(0,11fr)]">
        <aside aria-label="Filter" className="hidden overflow-y-auto overscroll-contain border-r p-4 lg:block">
          <div className="mb-3 flex min-h-8 items-center justify-between">
            <h2 className="text-item">Filter</h2>
            {active > 0 && (
              <button type="button" className="link text-note" onClick={clear}>
                Hapus
              </button>
            )}
          </div>
          <FilterForm value={filters} onChange={setFilters} cities={cities} />
        </aside>

        <section aria-label="Daftar lowongan" className="overflow-y-auto overscroll-contain lg:border-r">
          {shown.length > 0 ? (
            <ul>
              {shown.map((item) => (
                <JobRow
                  key={item.job.id}
                  item={item}
                  selected={item === selected}
                  onSelect={(event) => {
                    const newTab = event.metaKey || event.ctrlKey || event.shiftKey;
                    if (newTab || !window.matchMedia("(min-width: 1024px)").matches) return;
                    event.preventDefault();
                    setPickedId(item.job.id);
                  }}
                />
              ))}
            </ul>
          ) : (
            <div className="grid justify-items-start gap-3 p-6">
              <p>Tidak ada lowongan dengan filter ini.</p>
              <Button variant="secondary" onClick={clear}>
                Hapus filter
              </Button>
            </div>
          )}
        </section>

        <section aria-label="Detail lowongan" className="hidden min-h-0 min-w-0 lg:flex lg:flex-col">
          {selected ? (
            <>
              <JobDetail
                key={selected.job.id}
                item={selected}
                description={detail && "error" in detail ? detail.error : detail?.description}
                blockedBy={detail && "blockedBy" in detail ? detail.blockedBy : null}
                headingLevel="h2"
                onRemoved={() => setPickedId(null)}
                className="flex-1"
              />
              <p aria-live="polite" className="sr-only">
                {pickedId && `Menampilkan detail ${selected.job.title}`}
              </p>
            </>
          ) : (
            <p className="p-6 text-muted">Pilih lowongan untuk melihat detailnya.</p>
          )}
        </section>
      </div>
    </>
  );
}

export function JobExplorerSkeleton() {
  return (
    <div className="panel lg:grid lg:h-[calc(100dvh-10rem)] lg:min-h-[30rem] lg:grid-cols-[12.5rem_minmax(0,9fr)_minmax(0,11fr)] lg:overflow-hidden">
      <div className="hidden border-r lg:block" />
      <div className="lg:border-r">
        <JobListSkeleton />
      </div>
      <div className="hidden lg:block">
        <JobDetailSkeleton />
      </div>
    </div>
  );
}
