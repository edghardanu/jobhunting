/** Kamus keahlian. Entri pertama adalah nama baku, sisanya ejaan lain. Ejaan lain yang berhuruf besar harus sama persis. */
const RAW: string[][] = [
  // Teknologi
  ["JavaScript", "java script", "ecmascript"], ["TypeScript"], ["React", "react.js", "reactjs"], ["Next.js", "nextjs"],
  ["Vue.js", "vue", "vuejs"], ["Nuxt.js", "nuxt"], ["Angular"], ["Svelte"], ["HTML", "html5"], ["CSS", "css3"], ["Sass", "scss"],
  ["Tailwind CSS", "tailwind"], ["Bootstrap"], ["jQuery"], ["Node.js", "nodejs"], ["Express.js", "expressjs", "Express"], ["NestJS", "nest.js"],
  ["PHP"], ["Laravel"], ["CodeIgniter"], ["Symfony"], ["WordPress"], ["Python"], ["Django"], ["Flask"], ["FastAPI"],
  ["Java"], ["Spring Boot", "springboot", "Spring"], ["Kotlin"], ["Swift"], ["Flutter"], ["Dart"], ["React Native"], ["Android"], ["iOS"],
  ["Go", "golang"], ["Rust"], ["C++"], ["C#"], [".NET", "asp.net", "dotnet"], ["Ruby on Rails", "ruby"], ["Scala"],
  ["GraphQL"], ["REST API", "restful", "REST"], ["gRPC"], ["Microservices"], ["SQL"], ["MySQL", "mariadb"], ["PostgreSQL", "postgres"],
  ["SQL Server", "mssql"], ["Oracle"], ["MongoDB"], ["Redis"], ["Elasticsearch"], ["Firebase"], ["Kafka"], ["RabbitMQ"],
  ["Docker"], ["Kubernetes", "k8s"], ["AWS", "amazon web services"], ["Google Cloud", "gcp"], ["Azure"], ["Terraform"], ["Ansible"],
  ["CI/CD", "jenkins", "github actions", "gitlab ci"], ["Git", "github", "gitlab"], ["Linux"], ["Nginx"], ["Bash", "shell scripting"],
  ["Jest"], ["Cypress"], ["Playwright"], ["Selenium"], ["Postman"], ["JMeter"], ["Manual Testing", "uat"], ["Automation Testing", "test automation"],
  ["Jaringan Komputer", "computer networking", "network administration", "tcp/ip", "mikrotik", "cisco", "Networking"], ["Troubleshooting"], ["Penetration Testing", "pentest"], ["Agile"], ["Scrum"], ["Jira"],
  // Data
  ["Pandas"], ["NumPy"], ["R"], ["Excel", "microsoft excel", "ms excel", "spreadsheet", "google sheets"], ["Power BI", "powerbi"], ["Tableau"],
  ["Looker Studio", "looker", "data studio"], ["Statistika", "statistics", "statistical analysis"], ["Machine Learning"], ["Deep Learning"],
  ["TensorFlow"], ["PyTorch"], ["NLP"], ["Data Visualization", "visualisasi data"], ["Data Analysis", "analisis data", "data analytics"],
  ["ETL"], ["Airflow"], ["BigQuery"], ["Spark", "hadoop"], ["SPSS"],
  // Desain dan konten
  ["Figma"], ["Adobe XD"], ["Sketch"], ["Wireframing", "wireframe"], ["Prototyping", "prototype"], ["User Research", "riset pengguna"], ["Design System"],
  ["Adobe Photoshop", "photoshop"], ["Adobe Illustrator", "illustrator"], ["CorelDRAW", "corel draw", "corel"], ["Canva"], ["Adobe Premiere", "premiere pro", "premiere"],
  ["After Effects"], ["CapCut"], ["Fotografi", "photography"], ["Videografi", "videography"], ["Copywriting"], ["Penulisan Konten", "content writing", "menulis artikel"],
  ["AutoCAD"], ["SketchUp"], ["Revit"], ["SolidWorks"], ["3ds Max"], ["Blender"],
  // Pemasaran dan penjualan
  ["SEO"], ["SEM", "google ads", "adwords"], ["Meta Ads", "facebook ads", "instagram ads"], ["TikTok Ads"], ["Google Analytics", "ga4"],
  ["Social Media Management", "media sosial", "social media"], ["Email Marketing"], ["Content Planning", "content plan"], ["Branding"], ["Event Management", "event organizer"],
  ["Negosiasi", "negotiation"], ["Sales", "penjualan"], ["CRM", "salesforce", "hubspot"], ["Lead Generation"], ["Riset Pasar", "market research"], ["Public Speaking"], ["Presentasi", "presentation"],
  // Keuangan
  ["Akuntansi", "accounting"], ["Laporan Keuangan", "financial report", "financial statement"], ["Perpajakan", "pajak", "tax", "brevet", "e-faktur"],
  ["Accurate", "accurate online", "software accurate", "program accurate", "aplikasi accurate"], ["SAP"], ["MYOB"], ["Xero"], ["QuickBooks"], ["Budgeting", "anggaran"], ["Rekonsiliasi Bank", "bank reconciliation"], ["Audit", "auditing"],
  ["Financial Modeling", "financial modelling"], ["Payroll", "penggajian"], ["Invoicing", "invoice"],
  // Administrasi, SDM, operasional
  ["Microsoft Office", "ms office"], ["Microsoft Word", "ms word"], ["PowerPoint", "microsoft powerpoint"], ["Data Entry", "input data"], ["Administrasi", "administration"],
  ["Korespondensi", "surat menyurat"], ["Arsip", "filing", "pengarsipan"], ["Rekrutmen", "recruitment", "talent acquisition"], ["Training", "pelatihan karyawan"],
  ["Hubungan Industrial", "industrial relations"], ["BPJS"], ["Manajemen Proyek", "project management"], ["Manajemen Waktu", "time management"], ["Kepemimpinan", "leadership"],
  ["Manajemen Stok", "inventory", "stock opname", "inventaris"], ["Logistik", "logistics"], ["Pengadaan", "procurement", "purchasing"], ["PPIC"], ["Quality Control", "kendali mutu"],
  ["ISO 9001"], ["K3", "hse", "ak3"], ["Lean Manufacturing", "lean management", "kaizen", "5s", "Lean"], ["Six Sigma"], ["PLC"], ["Kontrak", "contract drafting", "legal drafting"],
  ["RAB", "estimasi biaya"], ["Forklift"], ["SIM A"], ["SIM C"], ["SIM B1"],
  // Layanan
  ["Customer Service", "layanan pelanggan", "customer support"], ["Komunikasi", "communication"], ["Zendesk"], ["Mengajar", "teaching"], ["Kurikulum", "curriculum"],
  ["Penerjemahan", "translation"], ["Barista", "latte art"], ["Memasak", "cooking"], ["Kasir", "cashier", "pos system"], ["STR"], ["Farmasi", "pharmacy"],
  // Bahasa
  ["Bahasa Inggris", "english", "toefl", "ielts", "toeic"], ["Bahasa Mandarin", "mandarin", "hsk"], ["Bahasa Jepang", "japanese", "jlpt"], ["Bahasa Korea", "korean", "topik"],
  ["Bahasa Arab", "arabic"], ["Bahasa Jerman", "german"],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Nama yang juga kata biasa: hanya dikenali dengan huruf besar yang tepat. */
const CASE_SENSITIVE = new Set(["Go", "R", "Dart", "Swift", "Rust", "Spark", "STR", "SEM", "Sketch", "Oracle", "Accurate"]);

/** Singkatan dan frasa Inggris yang memuat nama keahlian tanpa memaksudkannya. */
const NOISE = /\bA\/R\b|\bR ?& ?D\b|\bgo-to\b|\breact (?:to|quickly)\b/gi;

const ENTRIES = RAW.map(([name, ...aliases]) => {
  const isStrict = (s: string) => (s === name ? CASE_SENSITIVE.has(s) : /\p{Lu}/u.test(s));
  const boundary = (names: string[]) => `(?<![\\p{L}\\p{N}+#.])(?:${names.map(escape).join("|")})(?![\\p{L}\\p{N}+#])`;
  const spellings = [name, ...aliases];
  const strict = spellings.filter(isStrict);
  const loose = spellings.filter((s) => !isStrict(s));
  const patterns: RegExp[] = [];
  if (loose.length) patterns.push(new RegExp(boundary(loose), "iu"));
  if (strict.length) {
    // Huruf besar di awal kalimat belum tentu nama: "Accurate data entry", "Go above and beyond".
    const opening = `(?<=(?:^|[.!?:;•*–-])\\s*)(?:${strict.map(escape).join("|")}) (?!(?:dan|atau|developer|engineer|programming) )\\p{Ll}`;
    patterns.push(new RegExp(`(?!${opening})${boundary(strict)}`, "mu"));
  }
  return { name, aliases, patterns };
});

export const SKILL_NAMES = ENTRIES.map((e) => e.name);

const CANONICAL = new Map<string, string>();
for (const e of ENTRIES) {
  CANONICAL.set(e.name.toLowerCase(), e.name);
  for (const a of e.aliases.map((s) => s.toLowerCase())) if (!CANONICAL.has(a)) CANONICAL.set(a, e.name);
}

export function canonicalSkill(raw: string) {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  return CANONICAL.get(trimmed.toLowerCase()) ?? trimmed;
}

export function detectSkills(text: string): string[] {
  const clean = text.replace(NOISE, " ");
  return ENTRIES.filter((e) => e.patterns.some((p) => p.test(clean))).map((e) => e.name);
}

/**
 * Kata yang juga sering dipakai untuk menggambarkan perusahaan atau proses rekrutmennya
 * ("tim rekrutmen", "aplikasi logistik"). Di lowongan, kata ini baru dihitung sebagai
 * keahlian bila muncul di judul, di butir daftar, atau di kalimat yang berisi syarat.
 */
const AMBIGUOUS = new Set([
  "Rekrutmen", "Training", "Logistik", "Sales", "Komunikasi", "Administrasi", "Kontrak", "Branding", "Kasir", "Farmasi", "Pengadaan", "Audit", "Arsip", "Kepemimpinan",
]);
const REQUIREMENT = /menguasai|memahami|mengerti|pengalaman|berpengalaman|mampu|bisa|terbiasa|terampil|paham|syarat|kualifikasi|keahlian|menangani|mengelola|experience|proficien|familiar|knowledge|skill|ability|manage/i;
const CONTACT = /\S+@\S+|https?:\/\/\S+|www\.\S+/g;

/** Keahlian yang diminta sebuah lowongan. Alamat email dan tautan tidak ikut dibaca. */
export function detectJobSkills(title: string, description: string): string[] {
  const text = description.replace(CONTACT, " ");
  const strong = `${title}\n${text.split(/\n|(?<=[.!?])\s/).filter((line) => /^\s*[•*-]/.test(line) || REQUIREMENT.test(line)).join("\n")}`;
  const required = new Set(detectSkills(strong));
  return detectSkills(`${title}\n${text}`).filter((name) => !AMBIGUOUS.has(name) || required.has(name));
}

export function uniqueSkills(skills: string[]) {
  const seen = new Map<string, string>();
  for (const s of skills) {
    const name = canonicalSkill(s);
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()];
}
