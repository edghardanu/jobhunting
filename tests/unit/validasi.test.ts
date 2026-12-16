import { describe, expect, it } from "vitest";
import { automationSchema, fieldErrors, preferenceSchema, uploadSchema } from "@/lib/validation";

const valid = {
  jobTitles: ["Frontend Developer"],
  salaryMin: 7_000_000,
  salaryMax: 12_000_000,
  locations: ["Jakarta"],
  workModes: ["hybrid"],
  jobTypes: [],
  minExperience: "1-3",
  minEducation: "s1",
  companyBlacklist: [],
};
const errorsOf = (patch: object) => {
  const result = preferenceSchema.safeParse({ ...valid, ...patch });
  return result.success ? {} : fieldErrors(result.error);
};

describe("preferensi", () => {
  it("menerima data lengkap", () => expect(errorsOf({})).toEqual({}));
  it("F-20: 1 sampai 5 posisi", () => {
    expect(errorsOf({ jobTitles: [] })).toHaveProperty("jobTitles");
    expect(errorsOf({ jobTitles: ["a", "b", "c", "d", "e", "f"] })).toHaveProperty("jobTitles");
  });
  it("F-21: minimum tidak boleh melebihi maksimum", () => expect(errorsOf({ salaryMin: 13_000_000 })).toHaveProperty("salaryMax"));
  it("F-22: kota wajib kecuali hanya remote", () => {
    expect(errorsOf({ locations: [] })).toHaveProperty("locations");
    expect(errorsOf({ locations: [], workModes: ["remote"] })).toEqual({});
  });
});

describe("batas sistem", () => {
  it("batas harian paling banyak 10 dan ambang otomatis paling rendah 80", () => {
    expect(automationSchema.safeParse({ dailyLimit: 11 }).success).toBe(false);
    expect(automationSchema.safeParse({ scoreThreshold: 79 }).success).toBe(false);
    expect(automationSchema.safeParse({ dailyLimit: 10, scoreThreshold: 80 }).success).toBe(true);
  });
  it("hanya menerima PDF", () => expect(uploadSchema.safeParse({ fileName: "cv.docx", sizeBytes: 10, mimeType: "application/msword" }).success).toBe(false));
});
