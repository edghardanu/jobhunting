import type { RawJob } from "../src/lib/jobs/types";

type DemoJob = Omit<RawJob, "postedAt" | "expiresAt"> & { daysAgo: number; openDays: number };

const juta = (n: number) => n * 1_000_000;

/**
 * Lowongan fiktif untuk mode lokal. Domain .example dicadangkan (RFC 2606),
 * jadi email lamaran tidak mungkin sampai ke perusahaan sungguhan.
 */
export const DEMO_JOBS: DemoJob[] = [
  {
    externalId: "contoh-01", title: "Frontend Developer", company: "PT Nusa Digital Karya", location: "Jakarta Selatan",
    description: "Kami mencari Frontend Developer untuk membangun dasbor pelanggan.\n\nTanggung jawab:\n• Membangun antarmuka dengan React dan TypeScript\n• Bekerja sama dengan desainer di Figma\n• Menjaga kecepatan dan aksesibilitas halaman\n\nSyarat:\n• Pengalaman minimal 1 tahun sebagai web developer\n• Menguasai React, JavaScript, CSS, dan Git\n• Pendidikan minimal D3 semua jurusan\n\nKirim CV ke rekrutmen@nusadigital.example.",
    applyEmail: "rekrutmen@nusadigital.example", salaryMin: juta(8), salaryMax: juta(13), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 1, minEducation: "d3", daysAgo: 1, openDays: 24,
  },
  {
    externalId: "contoh-02", title: "React Developer", company: "PT Sagara Teknologi Pratama", location: "Bandung",
    description: "Tim produk kami membutuhkan React Developer untuk aplikasi logistik.\n\nYang akan dikerjakan:\n• Mengembangkan fitur dengan React, Next.js, dan Tailwind CSS\n• Menghubungkan REST API\n• Menulis pengujian dengan Jest\n\nSyarat:\n• Pengalaman 2 tahun membangun aplikasi web\n• Terbiasa dengan Git dan TypeScript",
    applyEmail: "karier@sagarateknologi.example", salaryMin: juta(9), salaryMax: juta(15), workMode: "remote", jobType: "penuh_waktu", minExperience: 2, daysAgo: 2, openDays: 21,
  },
  {
    externalId: "contoh-03", title: "Junior Web Developer", company: "CV Aksara Kreasi", location: "Yogyakarta",
    description: "Lulusan baru dipersilakan melamar.\n\nPekerjaan:\n• Membuat situs perusahaan dengan HTML, CSS, JavaScript, dan WordPress\n• Memperbaiki tampilan di ponsel\n\nSyarat:\n• Pendidikan minimal SMK jurusan RPL\n• Memahami dasar PHP dan MySQL",
    applyEmail: "kerja@aksarakreasi.example", salaryMin: juta(3.5), salaryMax: juta(5), workMode: "onsite", jobType: "penuh_waktu", minExperience: 0, minEducation: "sma", daysAgo: 3, openDays: 18,
  },
  {
    externalId: "contoh-04", title: "Full Stack Developer", company: "PT Rantai Pasok Nusantara", location: "Jakarta Barat",
    description: "Anda akan mengembangkan sistem gudang dari basis data sampai antarmuka.\n\nSyarat:\n• Pengalaman minimal 3 tahun dengan Node.js dan React\n• Menguasai PostgreSQL dan Docker\n• Pendidikan minimal S1 Teknik Informatika atau setara",
    applyEmail: "hr@rantaipasok.example", salaryMin: juta(12), salaryMax: juta(20), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 3, minEducation: "s1", daysAgo: 1, openDays: 28,
  },
  {
    externalId: "contoh-05", title: "Frontend Engineer (Vue.js)", company: "PT Lentera Edukasi Digital", location: "Surabaya",
    description: "We are building a learning platform for Indonesian schools.\n\nWhat you will do:\n• Build web features with Vue.js and TypeScript\n• Work with designers and backend engineers\n\nRequirements:\n• 2+ years of experience with modern JavaScript\n• Good communication in English",
    url: "https://karier.lenteraedukasi.example/frontend-engineer", salaryMin: juta(10), salaryMax: juta(16), workMode: "remote", jobType: "kontrak", minExperience: 2, daysAgo: 4, openDays: 20,
  },
  {
    externalId: "contoh-06", title: "Backend Developer (Laravel)", company: "PT Mitra Usaha Sentosa", location: "Semarang",
    description: "Mengembangkan sistem kasir dan laporan penjualan.\n\nSyarat:\n• Pengalaman 1 tahun dengan PHP dan Laravel\n• Menguasai MySQL dan REST API\n• Terbiasa dengan Git",
    applyEmail: "rekrutmen@mitrausaha.example", salaryMin: juta(6), salaryMax: juta(9), workMode: "onsite", jobType: "penuh_waktu", minExperience: 1, daysAgo: 5, openDays: 22,
  },
  {
    externalId: "contoh-07", title: "Software Engineer", company: "PT Arus Data Indonesia", location: "Jakarta Pusat",
    description: "Bergabung dengan tim platform data.\n\nSyarat:\n• Pengalaman minimal 2 tahun dengan Go atau Java\n• Memahami PostgreSQL, Redis, dan Docker\n• Pendidikan minimal S1",
    applyEmail: "talent@arusdata.example", salaryMin: juta(13), salaryMax: juta(22), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 2, minEducation: "s1", daysAgo: 2, openDays: 30,
  },
  {
    externalId: "contoh-08", title: "Magang Frontend Developer", company: "PT Nusa Digital Karya", location: "Jakarta Selatan",
    description: "Program magang 6 bulan dengan uang saku.\n\nSyarat:\n• Mahasiswa tingkat akhir atau lulusan baru\n• Memahami HTML, CSS, dan JavaScript\n• Pernah memakai React menjadi nilai tambah",
    applyEmail: "magang@nusadigital.example", salaryMin: juta(2.5), salaryMax: juta(3.5), workMode: "hybrid", jobType: "magang", minExperience: 0, daysAgo: 1, openDays: 14,
  },
  {
    externalId: "contoh-09", title: "QA Engineer", company: "PT Sagara Teknologi Pratama", location: "Bandung",
    description: "Memastikan setiap rilis aplikasi berjalan baik.\n\nSyarat:\n• Pengalaman 1 tahun di Manual Testing\n• Mengenal Postman dan Cypress\n• Teliti dan komunikatif",
    applyEmail: "karier@sagarateknologi.example", salaryMin: juta(6), salaryMax: juta(9), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 1, daysAgo: 6, openDays: 19,
  },
  {
    externalId: "contoh-10", title: "Data Analyst", company: "PT Pasar Segar Mandiri", location: "Tangerang Selatan",
    description: "Mengolah data penjualan harian untuk tim operasional.\n\nSyarat:\n• Pengalaman 1 tahun sebagai analis data\n• Menguasai SQL dan Excel\n• Mampu membuat laporan di Looker Studio atau Tableau\n• Pendidikan minimal S1 Statistika, Matematika, atau setara",
    applyEmail: "hrd@pasarsegar.example", salaryMin: juta(7), salaryMax: juta(11), workMode: "onsite", jobType: "penuh_waktu", minExperience: 1, minEducation: "s1", daysAgo: 2, openDays: 25,
  },
  {
    externalId: "contoh-11", title: "Business Intelligence Analyst", company: "PT Arus Data Indonesia", location: "Jakarta Pusat",
    description: "You will turn raw product data into weekly reports.\n\nRequirements:\n• 2 years of experience in data analytics\n• Strong SQL, Python, and Power BI\n• Bachelor's degree in any field",
    applyEmail: "talent@arusdata.example", salaryMin: juta(10), salaryMax: juta(16), workMode: "remote", jobType: "penuh_waktu", minExperience: 2, minEducation: "s1", daysAgo: 3, openDays: 27,
  },
  {
    externalId: "contoh-12", title: "Staf Administrasi", company: "PT Bumi Logistik Utama", location: "Bekasi",
    description: "Mengelola surat masuk, arsip, dan data pengiriman.\n\nSyarat:\n• Pendidikan minimal SMA/SMK\n• Menguasai Microsoft Office terutama Excel\n• Teliti dalam input data\n• Lulusan baru dipersilakan melamar",
    applyEmail: "rekrutmen@bumilogistik.example", salaryMin: juta(4.8), salaryMax: juta(5.6), workMode: "onsite", jobType: "penuh_waktu", minExperience: 0, minEducation: "sma", daysAgo: 1, openDays: 16,
  },
  {
    externalId: "contoh-13", title: "Admin Gudang", company: "PT Pasar Segar Mandiri", location: "Tangerang",
    description: "Mencatat barang masuk dan keluar, lalu menyiapkan laporan stok.\n\nSyarat:\n• Pendidikan minimal SMA/SMK\n• Pengalaman 1 tahun di bagian gudang\n• Memahami stock opname dan Excel",
    applyEmail: "hrd@pasarsegar.example", salaryMin: juta(4.7), salaryMax: juta(5.5), workMode: "onsite", jobType: "kontrak", minExperience: 1, minEducation: "sma", daysAgo: 4, openDays: 15,
  },
  {
    externalId: "contoh-14", title: "Accounting Staff", company: "PT Graha Cipta Bangunan", location: "Surabaya",
    description: "Menyusun jurnal dan laporan keuangan bulanan.\n\nSyarat:\n• Pendidikan minimal D3 Akuntansi\n• Pengalaman 1 tahun di bidang akuntansi\n• Menguasai Accurate dan Excel\n• Memahami perpajakan dasar",
    applyEmail: "karier@grahacipta.example", salaryMin: juta(5), salaryMax: juta(7), workMode: "onsite", jobType: "penuh_waktu", minExperience: 1, minEducation: "d3", daysAgo: 2, openDays: 23,
  },
  {
    externalId: "contoh-15", title: "Finance Officer", company: "PT Lentera Edukasi Digital", location: "Surabaya",
    description: "Mengelola pembayaran vendor, rekonsiliasi bank, dan anggaran.\n\nSyarat:\n• Pendidikan minimal S1 Akuntansi atau Keuangan\n• Pengalaman 2 tahun di bidang keuangan\n• Terbiasa dengan Excel dan invoicing",
    applyEmail: "people@lenteraedukasi.example", salaryMin: juta(7), salaryMax: juta(10), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 2, minEducation: "s1", daysAgo: 5, openDays: 24,
  },
  {
    externalId: "contoh-16", title: "Digital Marketing Specialist", company: "CV Rasa Kota", location: "Bandung",
    description: "Menjalankan iklan dan mengukur hasilnya.\n\nSyarat:\n• Pengalaman 1 tahun mengelola Meta Ads dan Google Ads\n• Memahami SEO dan Google Analytics\n• Mampu menulis copywriting singkat",
    applyEmail: "tim@rasakota.example", salaryMin: juta(5.5), salaryMax: juta(8), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 1, daysAgo: 3, openDays: 20,
  },
  {
    externalId: "contoh-17", title: "Social Media Officer", company: "PT Langit Wisata Nusantara", location: "Denpasar",
    description: "Merencanakan konten harian untuk akun wisata kami.\n\nSyarat:\n• Pengalaman 1 tahun mengelola media sosial\n• Bisa memakai Canva dan CapCut\n• Mampu membuat content plan bulanan",
    applyEmail: "kerja@langitwisata.example", salaryMin: juta(4.5), salaryMax: juta(6.5), workMode: "hybrid", jobType: "kontrak", minExperience: 1, daysAgo: 6, openDays: 17,
  },
  {
    externalId: "contoh-18", title: "UI/UX Designer", company: "PT Nusa Digital Karya", location: "Jakarta Selatan",
    description: "Merancang alur dan tampilan aplikasi pelanggan.\n\nSyarat:\n• Pengalaman 2 tahun sebagai product designer\n• Menguasai Figma, wireframe, dan prototype\n• Pernah melakukan riset pengguna\n• Sertakan portofolio",
    applyEmail: "rekrutmen@nusadigital.example", salaryMin: juta(9), salaryMax: juta(14), workMode: "remote", jobType: "penuh_waktu", minExperience: 2, daysAgo: 2, openDays: 26,
  },
  {
    externalId: "contoh-19", title: "Graphic Designer", company: "CV Aksara Kreasi", location: "Yogyakarta",
    description: "Membuat materi promosi cetak dan digital.\n\nSyarat:\n• Menguasai Adobe Illustrator dan Photoshop\n• Pengalaman 1 tahun sebagai desainer grafis\n• Pendidikan minimal SMK",
    applyEmail: "kerja@aksarakreasi.example", salaryMin: juta(3.5), salaryMax: juta(5.5), workMode: "onsite", jobType: "penuh_waktu", minExperience: 1, minEducation: "sma", daysAgo: 4, openDays: 21,
  },
  {
    externalId: "contoh-20", title: "Customer Service", company: "PT Langit Wisata Nusantara", location: "Jakarta Timur",
    description: "Menjawab pertanyaan pelanggan lewat telepon dan email.\n\nSyarat:\n• Pendidikan minimal SMA/SMK\n• Komunikasi baik\n• Bersedia kerja bergiliran\n• Tanpa pengalaman dipersilakan melamar",
    url: "https://langitwisata.example/karier/customer-service", salaryMin: juta(5), salaryMax: juta(6), workMode: "onsite", jobType: "kontrak", minExperience: 0, minEducation: "sma", daysAgo: 1, openDays: 13,
  },
  {
    externalId: "contoh-21", title: "Sales Executive", company: "PT Graha Cipta Bangunan", location: "Medan",
    description: "Menawarkan bahan bangunan ke toko dan kontraktor.\n\nSyarat:\n• Pengalaman 1 tahun di penjualan\n• Punya SIM C dan kendaraan sendiri\n• Mampu bernegosiasi",
    applyEmail: "karier@grahacipta.example", salaryMin: juta(4.5), salaryMax: juta(8), workMode: "onsite", jobType: "penuh_waktu", minExperience: 1, daysAgo: 5, openDays: 25,
  },
  {
    externalId: "contoh-22", title: "HR Generalist", company: "PT Bumi Logistik Utama", location: "Bekasi",
    description: "Menangani rekrutmen, payroll, dan administrasi karyawan.\n\nSyarat:\n• Pendidikan minimal S1 Psikologi, Hukum, atau Manajemen\n• Pengalaman 2 tahun sebagai HRD\n• Memahami BPJS dan payroll",
    applyEmail: "rekrutmen@bumilogistik.example", salaryMin: juta(6.5), salaryMax: juta(9), workMode: "onsite", jobType: "penuh_waktu", minExperience: 2, minEducation: "s1", daysAgo: 3, openDays: 22,
  },
  {
    externalId: "contoh-23", title: "IT Support", company: "PT Mitra Usaha Sentosa", location: "Semarang",
    description: "Membantu karyawan menyelesaikan kendala komputer dan jaringan.\n\nSyarat:\n• Pendidikan minimal SMK TKJ\n• Memahami troubleshooting dan jaringan MikroTik\n• Lulusan baru dipersilakan melamar",
    applyEmail: "rekrutmen@mitrausaha.example", salaryMin: juta(3.8), salaryMax: juta(5), workMode: "onsite", jobType: "penuh_waktu", minExperience: 0, minEducation: "sma", daysAgo: 2, openDays: 19,
  },
  {
    externalId: "contoh-24", title: "Content Writer", company: "PT Lentera Edukasi Digital", location: "Jakarta",
    description: "Menulis artikel pendidikan untuk orang tua dan guru.\n\nSyarat:\n• Pengalaman 1 tahun di penulisan konten\n• Memahami SEO dasar\n• Sertakan tiga contoh tulisan",
    applyEmail: "people@lenteraedukasi.example", salaryMin: juta(3), salaryMax: juta(6), workMode: "remote", jobType: "lepas", minExperience: 1, daysAgo: 4, openDays: 24,
  },
  {
    externalId: "contoh-25", title: "Mobile Developer (Flutter)", company: "PT Sagara Teknologi Pratama", location: "Bandung",
    description: "Mengembangkan aplikasi kurir di Android dan iOS.\n\nSyarat:\n• Pengalaman 2 tahun dengan Flutter dan Dart\n• Pernah merilis aplikasi ke Play Store\n• Terbiasa dengan Firebase dan REST API",
    applyEmail: "karier@sagarateknologi.example", salaryMin: juta(9), salaryMax: juta(15), workMode: "hybrid", jobType: "penuh_waktu", minExperience: 2, daysAgo: 1, openDays: 29,
  },
  {
    externalId: "contoh-26", title: "Frontend Developer", company: "PT Karya Anak Bangsa Raya", location: "Depok",
    description: "Membangun portal layanan warga.\n\nSyarat:\n• Pengalaman 1 tahun dengan React atau Vue.js\n• Menguasai JavaScript dan CSS\n• Tidak dipungut biaya apa pun selama rekrutmen",
    applyEmail: "karier@karyaanakbangsa.example", workMode: "onsite", jobType: "kontrak", minExperience: 1, daysAgo: 2, openDays: 12,
  },
  // Contoh yang ditahan aturan penipuan (F-37). Tampil di admin, tidak di rekomendasi.
  {
    externalId: "contoh-27", title: "Admin Online Kerja dari Rumah", company: "PT Sukses Cepat", location: "Jakarta",
    description: "Cukup like dan follow, komisi harian langsung cair.\nPeserta wajib transfer biaya pendaftaran Rp150.000 ke rekening panitia.\nChat WhatsApp untuk info.",
    applyEmail: "admin@suksescepat.example", salaryMin: juta(10), salaryMax: juta(60), workMode: "remote", minExperience: 0, daysAgo: 0, openDays: 10,
  },
  {
    externalId: "contoh-28", title: "Staf Gudang", company: "PT Angkasa Cargo Abadi", location: "Tangerang",
    description: "Lulusan SMA/SMK, tanpa pengalaman.\nPelamar membayar biaya medical dan travel terlebih dahulu, uang diganti setelah diterima.",
    applyEmail: "hrd@angkasacargo.example", salaryMin: juta(6), salaryMax: juta(8), workMode: "onsite", minExperience: 0, minEducation: "sma", daysAgo: 1, openDays: 10,
  },
];
