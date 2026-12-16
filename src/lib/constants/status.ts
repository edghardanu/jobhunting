export const APPLICATION_STATUSES = [
  "menunggu_persetujuan",
  "antre",
  "terkirim",
  "diproses",
  "diterima",
  "ditolak",
  "gagal",
  "dibatalkan",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Sumber kabar yang ditampilkan di setiap titik Jalur Lamaran. */
export type EventSource = "sistem" | "email_perusahaan" | "pengguna" | "mitra";

/**
 * status: perubahan status.
 * perlu_konfirmasi: klasifikasi ragu atau "diterima", menunggu jawaban pengguna.
 * pengingat: belum ada kabar, status tidak berubah.
 * catatan: balasan masuk yang tidak mengubah status.
 */
export type EventKind = "status" | "perlu_konfirmasi" | "pengingat" | "catatan";

export type ApplyMode = "email" | "api" | "terbantu";

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  menunggu_persetujuan: "Menunggu persetujuan",
  antre: "Antre",
  terkirim: "Terkirim",
  diproses: "Diproses",
  diterima: "Diterima",
  ditolak: "Ditolak",
  gagal: "Gagal kirim",
  dibatalkan: "Dibatalkan",
};

export const SOURCE_LABEL: Record<EventSource, string> = {
  sistem: "Sistem",
  email_perusahaan: "Email perusahaan",
  pengguna: "Diisi sendiri",
  mitra: "Mitra",
};

export const APPLY_MODE: Record<ApplyMode, { label: string; action: string; explain: string }> = {
  email: {
    label: "Otomatis via email",
    action: "Lamar",
    explain: "Kami mengirim surat lamaran dan CV Anda ke email resmi perusahaan.",
  },
  api: {
    label: "Otomatis via mitra",
    action: "Lamar",
    explain: "Kami mengirim lamaran langsung ke sistem mitra.",
  },
  terbantu: {
    label: "Lamar di situs asal",
    action: "Siapkan lamaran",
    explain: "Kami menyiapkan surat dan jawaban. Anda yang mengirim di situs asal.",
  },
};

/** Diagram status pada PRD 5.6, ditambah pengiriman ulang dan email yang terpental. */
export const TRANSITIONS: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  menunggu_persetujuan: ["antre", "dibatalkan"],
  antre: ["terkirim", "gagal", "dibatalkan"],
  terkirim: ["diproses", "ditolak", "diterima", "gagal"],
  diproses: ["diterima", "ditolak"],
  gagal: ["antre", "dibatalkan"],
  diterima: [],
  ditolak: [],
  dibatalkan: [],
};

export function canTransition(from: ApplicationStatus, to: ApplicationStatus) {
  return TRANSITIONS[from].includes(to);
}

export const STATUS_TABS = [
  { id: "semua", label: "Semua" },
  { id: "tindakan", label: "Perlu tindakan" },
  { id: "diproses", label: "Diproses" },
  { id: "diterima", label: "Diterima" },
  { id: "ditolak", label: "Ditolak" },
] as const;

export type StatusTab = (typeof STATUS_TABS)[number]["id"];
