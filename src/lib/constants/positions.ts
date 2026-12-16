/** Kategori minat pekerjaan untuk F-20, dengan kata kunci untuk pencocokan judul. */
export const POSITION_GROUPS: { group: string; items: { label: string; aliases: string[] }[] }[] = [
  {
    group: "Teknologi",
    items: [
      { label: "Frontend Developer", aliases: ["front end", "front-end", "react developer", "web developer", "ui engineer", "pengembang frontend"] },
      { label: "Backend Developer", aliases: ["back end", "back-end", "api developer", "pengembang backend", "golang developer", "java developer"] },
      { label: "Full Stack Developer", aliases: ["fullstack", "full-stack", "web developer", "software engineer"] },
      { label: "Software Engineer", aliases: ["programmer", "software developer", "pengembang perangkat lunak", "web developer"] },
      { label: "Mobile Developer", aliases: ["android developer", "ios developer", "flutter developer", "react native developer"] },
      { label: "Data Analyst", aliases: ["analis data", "business intelligence", "bi analyst", "reporting analyst"] },
      { label: "Data Scientist", aliases: ["machine learning engineer", "ai engineer", "ilmuwan data"] },
      { label: "Data Engineer", aliases: ["etl developer", "big data engineer"] },
      { label: "DevOps Engineer", aliases: ["site reliability engineer", "sre", "cloud engineer", "system administrator"] },
      { label: "QA Engineer", aliases: ["quality assurance", "software tester", "test engineer", "sdet"] },
      { label: "IT Support", aliases: ["helpdesk", "technical support", "teknisi it", "network engineer"] },
      { label: "Cyber Security", aliases: ["security engineer", "security analyst", "keamanan siber"] },
      { label: "Product Manager", aliases: ["product owner", "associate product manager", "manajer produk"] },
      { label: "System Analyst", aliases: ["business analyst", "analis sistem", "analis bisnis"] },
    ],
  },
  {
    group: "Desain dan kreatif",
    items: [
      { label: "UI/UX Designer", aliases: ["product designer", "ux designer", "ui designer", "ux researcher"] },
      { label: "Graphic Designer", aliases: ["desainer grafis", "visual designer", "desain grafis"] },
      { label: "Content Writer", aliases: ["copywriter", "penulis konten", "seo writer", "editor"] },
      { label: "Content Creator", aliases: ["kreator konten", "social media creator", "host live"] },
      { label: "Video Editor", aliases: ["videografer", "videographer", "motion graphic"] },
    ],
  },
  {
    group: "Pemasaran dan penjualan",
    items: [
      { label: "Digital Marketing", aliases: ["digital marketer", "performance marketing", "seo specialist", "pemasaran digital"] },
      { label: "Social Media Specialist", aliases: ["social media officer", "admin media sosial", "community manager"] },
      { label: "Marketing", aliases: ["marketing officer", "brand executive", "pemasaran", "marketing communication"] },
      { label: "Sales Executive", aliases: ["sales representative", "staf penjualan", "account executive", "telemarketing"] },
      { label: "Business Development", aliases: ["partnership", "pengembangan bisnis", "bd executive"] },
      { label: "Account Manager", aliases: ["key account", "client relationship", "relationship officer"] },
    ],
  },
  {
    group: "Keuangan dan akuntansi",
    items: [
      { label: "Accounting Staff", aliases: ["akuntan", "staf akuntansi", "accountant", "akuntansi"] },
      { label: "Finance Staff", aliases: ["staf keuangan", "finance officer", "treasury", "keuangan"] },
      { label: "Tax Staff", aliases: ["staf pajak", "tax officer", "perpajakan"] },
      { label: "Auditor", aliases: ["internal audit", "audit junior", "external auditor"] },
      { label: "Financial Analyst", aliases: ["analis keuangan", "fp&a", "investment analyst"] },
    ],
  },
  {
    group: "Administrasi dan SDM",
    items: [
      { label: "Admin", aliases: ["staf administrasi", "administrative assistant", "administrasi", "data entry"] },
      { label: "Sekretaris", aliases: ["secretary", "executive assistant", "personal assistant"] },
      { label: "HR Staff", aliases: ["human resources", "hrd", "hr generalist", "personalia", "people operations"] },
      { label: "Recruiter", aliases: ["talent acquisition", "rekrutmen", "sourcer"] },
      { label: "General Affair", aliases: ["ga staff", "urusan umum", "office manager"] },
      { label: "Legal Staff", aliases: ["legal officer", "corporate legal", "hukum", "compliance"] },
    ],
  },
  {
    group: "Operasional dan teknik",
    items: [
      { label: "Project Manager", aliases: ["manajer proyek", "project coordinator", "scrum master"] },
      { label: "Operations Staff", aliases: ["staf operasional", "operation officer", "operasional"] },
      { label: "Supply Chain", aliases: ["logistik", "logistics", "warehouse", "gudang", "ppic"] },
      { label: "Procurement", aliases: ["purchasing", "pengadaan", "buyer"] },
      { label: "Mechanical Engineer", aliases: ["teknik mesin", "maintenance engineer", "teknisi mesin"] },
      { label: "Electrical Engineer", aliases: ["teknik elektro", "teknisi listrik", "instrument engineer"] },
      { label: "Civil Engineer", aliases: ["teknik sipil", "site engineer", "quantity surveyor", "drafter"] },
      { label: "Arsitek", aliases: ["architect", "interior designer", "desainer interior"] },
      { label: "HSE Officer", aliases: ["k3", "safety officer", "ehs"] },
      { label: "Quality Control", aliases: ["qc staff", "quality inspector", "kendali mutu"] },
      { label: "Operator Produksi", aliases: ["production operator", "staf produksi", "manufaktur"] },
      { label: "Driver", aliases: ["pengemudi", "sopir", "kurir"] },
    ],
  },
  {
    group: "Layanan dan lainnya",
    items: [
      { label: "Customer Service", aliases: ["layanan pelanggan", "customer support", "call center", "customer success"] },
      { label: "Guru", aliases: ["teacher", "tutor", "pengajar", "instruktur"] },
      { label: "Perawat", aliases: ["nurse", "tenaga kesehatan", "bidan"] },
      { label: "Apoteker", aliases: ["pharmacist", "asisten apoteker", "farmasi"] },
      { label: "Dokter", aliases: ["doctor", "dokter umum", "medical officer"] },
      { label: "Barista", aliases: ["waiter", "waitress", "crew outlet", "food and beverage"] },
      { label: "Chef", aliases: ["cook", "juru masak", "kitchen staff"] },
      { label: "Hotel Staff", aliases: ["front office", "housekeeping", "resepsionis", "receptionist"] },
      { label: "Store Crew", aliases: ["kasir", "cashier", "pramuniaga", "retail staff"] },
      { label: "Translator", aliases: ["penerjemah", "interpreter"] },
    ],
  },
];

export const POSITIONS = POSITION_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })));
