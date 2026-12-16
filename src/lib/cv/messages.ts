export type PdfProblem = "terlalu_besar" | "bukan_pdf" | "terkunci" | "rusak" | "berbahaya";

/** Teks keadaan unggah dari DESIGN 4.4. Dipakai di klien dan server. */
export const PDF_MESSAGE: Record<PdfProblem, string> = {
  terlalu_besar: "Berkas melebihi 10 MB. Kompres PDF lalu unggah lagi.",
  bukan_pdf: "Hanya PDF yang diterima. Simpan CV sebagai PDF.",
  terkunci: "PDF berkata sandi. Hapus kata sandinya lalu unggah lagi.",
  rusak: "PDF tidak bisa dibuka. Simpan ulang CV sebagai PDF lalu unggah lagi.",
  berbahaya: "PDF berisi skrip atau lampiran. Simpan ulang CV sebagai PDF biasa lalu unggah lagi.",
};
