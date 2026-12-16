/** Kota yang dapat dipilih pada F-22 beserta ejaan lain yang sering muncul di lowongan. */
const RAW: [string, ...string[]][] = [
  ["Jakarta", "dki jakarta", "jkt", "jakarta raya"],
  ["Jakarta Selatan", "south jakarta", "jaksel"],
  ["Jakarta Pusat", "central jakarta", "jakpus"],
  ["Jakarta Barat", "west jakarta", "jakbar"],
  ["Jakarta Timur", "east jakarta", "jaktim"],
  ["Jakarta Utara", "north jakarta", "jakut"],
  ["Bogor"], ["Depok"], ["Tangerang"], ["Tangerang Selatan", "south tangerang", "tangsel", "bsd", "bintaro"],
  ["Bekasi"], ["Cikarang"], ["Karawang"], ["Bandung"], ["Cimahi"], ["Cirebon"], ["Sukabumi"], ["Tasikmalaya"], ["Purwakarta"],
  ["Serang"], ["Cilegon"], ["Semarang"], ["Surakarta", "solo"], ["Yogyakarta", "jogja", "jogjakarta", "diy"],
  ["Sleman"], ["Magelang"], ["Purwokerto", "banyumas"], ["Tegal"], ["Pekalongan"], ["Kudus"], ["Salatiga"], ["Klaten"],
  ["Surabaya"], ["Sidoarjo"], ["Gresik"], ["Malang"], ["Mojokerto"], ["Pasuruan"], ["Kediri"], ["Madiun"], ["Jember"], ["Banyuwangi"],
  ["Denpasar"], ["Badung", "kuta", "seminyak", "canggu"], ["Gianyar", "ubud"], ["Bali"], ["Mataram", "lombok"], ["Kupang"], ["Labuan Bajo"],
  ["Medan"], ["Deli Serdang"], ["Pematangsiantar"], ["Banda Aceh"], ["Padang"], ["Bukittinggi"], ["Pekanbaru"], ["Dumai"],
  ["Batam"], ["Tanjungpinang"], ["Jambi"], ["Palembang"], ["Bengkulu"], ["Bandar Lampung", "lampung"], ["Pangkalpinang"],
  ["Pontianak"], ["Palangka Raya", "palangkaraya"], ["Banjarmasin"], ["Banjarbaru"], ["Balikpapan"], ["Samarinda"], ["Bontang"], ["Tarakan"],
  ["Makassar"], ["Manado"], ["Palu"], ["Kendari"], ["Gorontalo"], ["Morowali"], ["Ambon"], ["Ternate"],
  ["Jayapura"], ["Sorong"], ["Manokwari"], ["Timika"], ["Merauke"],
];

export const CITIES = RAW.map(([name, ...aliases]) => ({ name, aliases }));
export const CITY_NAMES = CITIES.map((c) => c.name);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const PATTERNS = CITIES.map((c) => ({
  name: c.name,
  re: new RegExp(`(?<![\\p{L}])(?:${[c.name, ...c.aliases].map(escape).join("|")})(?![\\p{L}])`, "iu"),
}));

/** Mengambil nama kota baku dari teks lokasi bebas. */
export function detectCities(text: string): string[] {
  const found = PATTERNS.filter((p) => p.re.test(text)).map((p) => p.name);
  // "Jakarta Selatan" juga cocok dengan "Jakarta": simpan yang paling spesifik.
  return found.filter((name) => !found.some((other) => other !== name && other.startsWith(`${name} `)));
}

/** "Jakarta" mencakup seluruh wilayahnya, tetapi tidak sebaliknya. */
export function cityMatches(preferred: string, jobCity: string) {
  if (preferred === jobCity) return true;
  if (jobCity.startsWith(`${preferred} `)) {
    return preferred === "Jakarta";
  }
  if (preferred === "Bali") return ["Denpasar", "Badung", "Gianyar"].includes(jobCity);
  return false;
}
