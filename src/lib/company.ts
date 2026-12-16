/** Nama perusahaan tanpa bentuk badan usaha, untuk daftar hitam dan duplikat. */
export function normalizeCompany(name: string) {
  return name
    .toLowerCase()
    .replace(/\b(?:pt|cv|ud|tbk|persero|perum|inc|ltd|llc|corp|co)\b\.?/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
