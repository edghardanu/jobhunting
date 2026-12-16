import { z } from "zod";

export const experienceItemSchema = z.object({
  title: z.string().trim().max(160),
  company: z.string().trim().max(160),
  start: z.string().trim().max(20).describe("YYYY-MM, atau kosong bila tidak disebutkan"),
  end: z.string().trim().max(20).describe("YYYY-MM, 'sekarang', atau kosong bila tidak disebutkan"),
  description: z.string().trim().max(2000),
});
export type ExperienceItem = z.infer<typeof experienceItemSchema>;

export const educationItemSchema = z.object({
  institution: z.string().trim().max(200),
  major: z.string().trim().max(200),
  level: z.enum(["sma", "d3", "s1", "s2", "s3"]).nullable(),
  year: z.string().trim().max(20),
});
export type EducationItem = z.infer<typeof educationItemSchema>;

export const cvExtractionSchema = z.object({
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  city: z.string(),
  summary: z.string(),
  skills: z.array(z.string()),
  experiences: z.array(experienceItemSchema),
  educations: z.array(educationItemSchema),
});
export type CvExtraction = z.infer<typeof cvExtractionSchema>;
