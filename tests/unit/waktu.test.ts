import { describe, expect, it } from "vitest";
import { formatDateTime, formatSalary } from "@/lib/format";
import { isQuietHour, localDay, notificationTime } from "@/lib/time";

const on = { timeZone: "Asia/Jakarta", quietHours: true, dailyDigest: false };

describe("jam tenang 21.00 sampai 07.00", () => {
  it.each([
    ["2026-12-16T13:59:00Z", false],
    ["2026-12-16T14:00:00Z", true],
    ["2026-12-16T23:59:00Z", true],
    ["2026-12-17T00:00:00Z", false],
  ])("%s", (at, quiet) => expect(isQuietHour(new Date(at), "Asia/Jakarta")).toBe(quiet));

  it("menahan pesan malam sampai pukul 07.00 pengguna", () => {
    expect(notificationTime(new Date("2026-12-16T15:00:00Z"), on)).toEqual(new Date("2026-12-17T00:00:00Z"));
    expect(notificationTime(new Date("2026-12-16T15:00:00Z"), { ...on, timeZone: "Asia/Jayapura" })).toEqual(new Date("2026-12-16T22:00:00Z"));
  });
  it("siang hari langsung dikirim, ringkasan harian menunggu pagi", () => {
    const noon = new Date("2026-12-16T05:00:00Z");
    expect(notificationTime(noon, on)).toEqual(noon);
    expect(notificationTime(noon, { ...on, dailyDigest: true })).toEqual(new Date("2026-12-17T00:00:00Z"));
  });
  it("batas harian mengikuti tanggal setempat", () => expect(localDay(new Date("2026-12-16T17:30:00Z"), "Asia/Jakarta")).toBe("2026-12-17"));
});

describe("format", () => {
  it("tanggal seperti di DESIGN", () => {
    expect(formatDateTime(new Date("2026-12-14T02:02:00Z"))).toBe("14 Des, 09.02");
    expect(formatDateTime(new Date("2027-01-09T02:02:00Z"))).toBe("9 Jan, 09.02");
  });
  it("gaji seperti di DESIGN", () => {
    expect(formatSalary(8_000_000, 11_000_000)).toBe("Rp8–11 jt per bulan");
    expect(formatSalary(2_500_000, 3_500_000)).toBe("Rp2,5–3,5 jt per bulan");
    expect(formatSalary(null, null)).toBe("Gaji tidak disebutkan");
  });
});
