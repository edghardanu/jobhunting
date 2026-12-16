/** F-37: aturan deteksi lowongan mencurigakan. */
type Input = {
  title: string;
  company: string;
  description: string;
  applyEmail: string | null;
  salaryMax: number | null;
  minExperience: number | null;
};

const FREE_MAIL = new Set([
  "gmail.com", "yahoo.com", "yahoo.co.id", "ymail.com", "hotmail.com", "outlook.com", "icloud.com", "live.com", "aol.com", "rocketmail.com",
]);
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "sharklasers.com", "trashmail.com", "getnada.com",
]);

const FEE = /\b(?:biaya|uang|dana|deposit|ongkos)\b[^.\n]{0,30}\b(?:pendaftaran|administrasi|admin|seragam|pelatihan|training|jaminan|medical|mcu|tes|akomodasi|travel|id card)\b|\b(?:transfer|bayar|membayar|setor)\b[^.\n]{0,40}\b(?:rp|rekening|dana|uang|deposit|terlebih dahulu|dimuka|di muka)\b|\b(?:registration|training|processing) fee\b/i;
const NO_FEE = /tidak (?:ada |di)?(?:pungut|kenakan|meminta|memungut|dikenakan)|tanpa (?:ada )?(?:biaya|pungutan)|bebas biaya|gratis|free of charge|no fee|never ask|waspada|hati-hati|ditanggung|penipuan/i;
const SECRETS = /\b(?:pin atm|kartu atm|foto atm|nomor rekening|buku tabungan|kode otp|m-?banking|selfie (?:dengan )?ktp)\b/i;
const CHAT_ONLY = /\b(?:hubungi|chat|kirim|interview|wawancara)\b[^.\n]{0,30}\b(?:telegram|whatsapp|wa)\b/i;
const EASY_MONEY = /\b(?:cukup (?:like|follow|subscribe)|kerja (?:like|klik)|penghasilan (?:harian|jutaan) (?:tanpa|mudah)|komisi harian|tugas online berbayar|modal hp)\b/i;

/** Bukan penipuan, tetapi tidak pantas direkomendasikan kepada pencari kerja umum. */
const ADULT = /\b(?:only ?fans|nsfw|porn\w*|cam ?girls?|fan chat|adult (?:content|entertainment|industry|site|model)s?|konten dewasa)\b/i;

export function assessJob(job: Input): { blocked: boolean; reasons: string[] } {
  const strong: string[] = [];
  const weak: string[] = [];
  const sentences = job.description.split(/\n|(?<=[.!?])\s/);

  if (sentences.some((s) => FEE.test(s) && !NO_FEE.test(s))) strong.push("Meminta biaya atau transfer uang");
  if (sentences.some((s) => SECRETS.test(s) && !NO_FEE.test(s))) strong.push("Meminta data perbankan");
  if (ADULT.test(job.title) || ADULT.test(job.description) || /\b18\+/.test(job.title)) strong.push("Konten dewasa");
  if (EASY_MONEY.test(job.description)) strong.push("Menjanjikan penghasilan mudah");

  const domain = job.applyEmail?.split("@")[1] ?? "";
  if (DISPOSABLE.has(domain)) strong.push("Email lamaran memakai alamat sementara");
  else if (FREE_MAIL.has(domain) && /\b(?:PT|Tbk|Bank|Persero)\b/i.test(job.company)) {
    weak.push("Email lamaran tidak memakai domain perusahaan");
  }
  if (CHAT_ONLY.test(job.description)) weak.push("Proses hanya lewat aplikasi pesan");
  if ((job.salaryMax ?? 0) >= 50_000_000 && (job.minExperience ?? 0) <= 1) weak.push("Gaji tidak wajar untuk syaratnya");

  return { blocked: strong.length > 0 || weak.length >= 2, reasons: [...strong, ...weak] };
}
