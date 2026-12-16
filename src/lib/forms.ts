import { detectCities } from "./constants/cities";
import { experienceIdFromYears } from "./constants/options";
import type { schema } from "./db/client";
import type { PreferenceInput, ProfileInput } from "./validation";

type Profile = typeof schema.profiles.$inferSelect;
type Preferences = typeof schema.preferences.$inferSelect;

export const toProfileInput = (p: Profile): ProfileInput => ({
  fullName: p.fullName,
  email: p.email,
  phone: p.phone,
  city: p.city,
  summary: p.summary,
  skills: p.skills,
  experiences: p.experiences,
  educations: p.educations,
});

/** Nilai awal formulir. Preferensi yang belum pernah diisi ditebak dari profil. */
export function toPreferenceInput(prefs: Preferences | null, profile: Profile | null): PreferenceInput {
  if (prefs) {
    return {
      jobTitles: prefs.jobTitles,
      salaryMin: prefs.salaryMin,
      salaryMax: prefs.salaryMax,
      locations: prefs.locations,
      workModes: prefs.workModes,
      jobTypes: prefs.jobTypes,
      minExperience: prefs.minExperience,
      minEducation: prefs.minEducation,
      companyBlacklist: prefs.companyBlacklist,
    };
  }
  return {
    jobTitles: [],
    salaryMin: 0,
    salaryMax: 0,
    locations: detectCities(profile?.city ?? "").slice(0, 1),
    workModes: ["hybrid", "onsite"],
    jobTypes: [],
    minExperience: experienceIdFromYears(profile?.experienceYears ?? 0),
    minEducation: profile?.educationLevel ?? "sma",
    companyBlacklist: [],
  };
}
