export const COMPONENTS = ["keahlian", "posisi", "pengalaman", "gaji", "lokasi"] as const;
export type ComponentId = (typeof COMPONENTS)[number];

export type ScoreWeights = Record<ComponentId, number>;

/** Bobot awal dari PRD 5.4. */
export const DEFAULT_WEIGHTS: ScoreWeights = {
  keahlian: 35,
  posisi: 25,
  pengalaman: 20,
  gaji: 10,
  lokasi: 10,
};

export const COMPONENT_LABEL: Record<ComponentId, string> = {
  keahlian: "Keahlian",
  posisi: "Posisi dan minat",
  pengalaman: "Pengalaman",
  gaji: "Gaji",
  lokasi: "Lokasi dan mode kerja",
};

export type ScoreComponent = { id: ComponentId; points: number; max: number; note: string };

export type MatchReasons = {
  components: ScoreComponent[];
  matchedSkills: string[];
  missingSkills: string[];
  /** Kalimat pendek alasan utama, dipakai di daftar dan pesan bot. */
  highlights: string[];
};
