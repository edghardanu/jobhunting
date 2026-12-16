import type { ApplicationStatus, ApplyMode } from "../constants/status";

/** Keadaan satu titik di Jalur Lamaran (DESIGN 3). */
export type StepState = "selesai" | "berjalan" | "belum" | "dilewati" | "diterima" | "ditolak" | "gagal" | "batal";
export type TrackStep = { id: "setuju" | "kirim" | "proses" | "hasil"; label: string; state: StepState };

export const STEP_TEXT: Record<StepState, string> = {
  selesai: "selesai",
  berjalan: "sedang berlangsung",
  belum: "belum terjadi",
  dilewati: "tidak ada kabar",
  diterima: "diterima",
  ditolak: "ditolak",
  gagal: "gagal",
  batal: "dibatalkan",
};

type Input = { status: ApplicationStatus; mode: ApplyMode; approvedAt: Date | null; sentAt: Date | null; processed: boolean };

/**
 * Empat titik ringkas. Titik "Terkirim" pada mode terbantu tetap kosong sampai
 * pengguna menekan "Sudah saya lamar".
 */
export function trackSteps({ status, mode, approvedAt, sentAt, processed }: Input): TrackStep[] {
  const build = (setuju: StepState, kirim: StepState, proses: StepState, hasil: StepState): TrackStep[] => [
    { id: "setuju", label: "Disetujui", state: setuju },
    { id: "kirim", label: "Terkirim", state: kirim },
    { id: "proses", label: "Diproses", state: proses },
    { id: "hasil", label: "Hasil", state: hasil },
  ];
  const passed: StepState = processed ? "selesai" : "dilewati";
  switch (status) {
    case "menunggu_persetujuan":
      return build("berjalan", "belum", "belum", "belum");
    case "antre":
      return build("selesai", mode === "terbantu" ? "belum" : "berjalan", "belum", "belum");
    case "terkirim":
      return build("selesai", "selesai", "belum", "belum");
    case "diproses":
      return build("selesai", "selesai", "berjalan", "belum");
    case "diterima":
      return build("selesai", "selesai", passed, "diterima");
    case "ditolak":
      return build("selesai", "selesai", passed, "ditolak");
    case "gagal":
      return build("selesai", "gagal", "belum", "belum");
    case "dibatalkan":
      return approvedAt ? build("selesai", sentAt ? "selesai" : "batal", "belum", "belum") : build("batal", "belum", "belum", "belum");
  }
}
