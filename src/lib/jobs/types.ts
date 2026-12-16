import type { EducationId, JobTypeId, WorkModeId } from "../constants/options";

/** Bentuk lowongan dari sumber mana pun sebelum dinormalkan. */
export type RawJob = {
  externalId: string;
  title: string;
  company: string;
  location?: string;
  description?: string;
  url?: string | null;
  salaryText?: string;
  salaryMin?: number | null;
  salaryMax?: number | null;
  workMode?: WorkModeId | null;
  jobType?: JobTypeId | null;
  minExperience?: number | null;
  minEducation?: EducationId | null;
  applyEmail?: string | null;
  postedAt?: Date | null;
  expiresAt?: Date | null;
  isSnippet?: boolean;
  /** Gaji dalam mata uang asing, ditampilkan apa adanya. */
  salaryNote?: string;
  /** Sumber mewajibkan lamaran lewat tautannya, jadi email di deskripsi tidak dipakai. */
  applyOnSite?: boolean;
};
