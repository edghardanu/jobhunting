export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DEFAULT_TIMEZONE = "Asia/Jakarta";
export const QUIET_START = 21;
export const QUIET_END = 7;

export function isValidTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat("id-ID", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function parts(date: Date, timeZone: string) {
  const map = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  );
  return map as Record<"year" | "month" | "day" | "hour" | "minute" | "second", number>;
}

/** Selisih zona waktu terhadap UTC dalam milidetik. */
function offset(date: Date, timeZone: string) {
  const p = parts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Tanggal lokal pengguna sebagai YYYY-MM-DD. */
export function localDay(date: Date, timeZone: string) {
  const p = parts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Kejadian berikutnya dari jam tertentu di zona waktu pengguna. */
export function nextLocalHour(after: Date, hour: number, timeZone: string) {
  const p = parts(after, timeZone);
  let candidate = Date.UTC(p.year, p.month - 1, p.day, hour) - offset(after, timeZone);
  if (candidate <= after.getTime()) candidate += DAY;
  return new Date(candidate);
}

export function isQuietHour(date: Date, timeZone: string) {
  const { hour } = parts(date, timeZone);
  return hour >= QUIET_START || hour < QUIET_END;
}

/**
 * Waktu kirim notifikasi: segera, setelah jam tenang, atau bersama ringkasan harian.
 */
export function notificationTime(
  at: Date,
  options: { timeZone: string; quietHours: boolean; dailyDigest: boolean },
) {
  if (options.dailyDigest) return nextLocalHour(at, QUIET_END, options.timeZone);
  if (options.quietHours && isQuietHour(at, options.timeZone)) {
    return nextLocalHour(at, QUIET_END, options.timeZone);
  }
  return at;
}
