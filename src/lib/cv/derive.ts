import { EDUCATION_OPTIONS, educationRank, type EducationId } from "../constants/options";
import type { EducationItem, ExperienceItem } from "./types";

function monthIndex(value: string, now: Date) {
  if (/^sekarang$/i.test(value)) return now.getUTCFullYear() * 12 + now.getUTCMonth();
  const m = value.match(/^(\d{4})(?:-(\d{1,2}))?$/);
  return m ? Number(m[1]) * 12 + Number(m[2] ?? 1) - 1 : null;
}

/** Total tahun pengalaman. Pekerjaan yang waktunya bertumpuk tidak dihitung dua kali. */
export function totalExperienceYears(items: Pick<ExperienceItem, "start" | "end">[], now: Date) {
  const ranges = items
    .map((i) => {
      const start = monthIndex(i.start, now);
      const end = monthIndex(i.end || i.start, now);
      return start !== null && end !== null && end >= start ? ([start, end + 1] as const) : null;
    })
    .filter((r) => r !== null)
    .sort((a, b) => a[0] - b[0]);
  let months = 0;
  let cursor = -Infinity;
  for (const [start, end] of ranges) {
    const from = Math.max(start, cursor);
    if (end > from) months += end - from;
    cursor = Math.max(cursor, end);
  }
  return Math.round((months / 12) * 10) / 10;
}

export function highestEducation(items: Pick<EducationItem, "level">[]): EducationId | null {
  const rank = Math.max(0, ...items.map((i) => educationRank(i.level)));
  return EDUCATION_OPTIONS.find((e) => e.rank === rank)?.id ?? null;
}
