import { DEFAULT_TIMEZONE } from "./time";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function dateParts(date: Date, timeZone: string) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => p.find((x) => x.type === type)?.value ?? "";
  return { day: String(Number(get("day"))), month: MONTHS[Number(get("month")) - 1], year: get("year"), time: `${get("hour")}.${get("minute")}` };
}

/** 14 Des 2026 */
export function formatDate(date: Date | number, timeZone = DEFAULT_TIMEZONE) {
  const p = dateParts(new Date(date), timeZone);
  return `${p.day} ${p.month} ${p.year}`;
}

/** 14 Des, 09.02 */
export function formatDateTime(date: Date | number, timeZone = DEFAULT_TIMEZONE) {
  const p = dateParts(new Date(date), timeZone);
  return `${p.day} ${p.month}, ${p.time}`;
}

/** 09.02.45 */
export const formatClock = (date: Date | number, timeZone = DEFAULT_TIMEZONE) => new Date(date).toLocaleTimeString("id-ID", { timeZone, hourCycle: "h23" });

export function formatRelative(date: Date | number, now: Date | number, timeZone = DEFAULT_TIMEZONE) {
  const diff = Number(now) - Number(new Date(date));
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return formatDate(date, timeZone);
}

const compact = (value: number) => {
  const jt = value / 1_000_000;
  if (jt >= 1) return `${Number(jt.toFixed(1)).toLocaleString("id-ID")}`;
  return `${Math.round(value / 1000)} rb`;
};

/** Rp8–11 jt per bulan */
export function formatSalary(min: number | null, max: number | null, suffix = " per bulan") {
  if (!min && !max) return "Gaji tidak disebutkan";
  const unit = (v: number) => (v >= 1_000_000 ? `${compact(v)} jt` : compact(v));
  if (min && max && min !== max) {
    return min >= 1_000_000
      ? `Rp${compact(min)}–${compact(max)} jt${suffix}`
      : `Rp${unit(min)}–${unit(max)}${suffix}`;
  }
  if (min && !max) return `Mulai Rp${unit(min)}${suffix}`;
  if (max && !min) return `Hingga Rp${unit(max)}${suffix}`;
  return `Rp${unit((min ?? max)!)}${suffix}`;
}

/** Gaji lowongan, termasuk yang hanya disebutkan dalam mata uang asing. */
export const jobSalary = (job: { salaryMin: number | null; salaryMax: number | null; salaryNote: string | null }, suffix?: string) =>
  !job.salaryMin && !job.salaryMax && job.salaryNote ? job.salaryNote : formatSalary(job.salaryMin, job.salaryMax, suffix);

export const formatNumber = (value: number) => value.toLocaleString("id-ID");
export const formatRupiah = (value: number) => `Rp${value.toLocaleString("id-ID")}`;

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}

export function joinNatural(items: string[]) {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, dan ${items.at(-1)}`;
}
