import type { schema } from "../db/client";

type Application = typeof schema.applications.$inferSelect;
type Job = typeof schema.jobs.$inferSelect;

/**
 * Kontrak mode B (otomatis via API). Setiap mitra resmi mendaftarkan adaptornya di sini
 * dengan kunci id sumber lowongan. Selama belum ada mitra, lowongan bermetode "api"
 * memakai mode C supaya pengguna tidak dijanjikan pengiriman yang tidak terjadi.
 */
export type PartnerAdapter = {
  submit(input: {
    application: Application;
    job: Job;
    letter: string;
    resume: Buffer;
  }): Promise<{ reference: string }>;
};

const adapters = new Map<string, PartnerAdapter>();

export const registerPartner = (sourceId: string, adapter: PartnerAdapter) => adapters.set(sourceId, adapter);
export const partnerFor = (sourceId: string) => adapters.get(sourceId);
