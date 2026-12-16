# PRD: LamarOtomatis (nama sementara)

| | |
|---|---|
| Versi | 1.0 (draf) |
| Tanggal | 16 Desember 2026 |
| Teknologi inti | Next.js, TypeScript, Turso, Telegram Bot |

## 1. Ringkasan

LamarOtomatis adalah website pencarian kerja. Pelamar cukup mengunggah CV PDF dan mengisi preferensi. Sistem lalu mencari lowongan yang cocok, melamar secara otomatis bila kanalnya mengizinkan, dan mengirim perkembangan status lewat Telegram.

### 1.1 Masalah
- Pelamar harus membuka banyak platform dan mengisi data yang sama berulang kali.
- Banyak lowongan yang dilamar tidak sesuai pengalaman, gaji, atau lokasi.
- Status lamaran tersebar dan sulit dipantau.

### 1.2 Tujuan dan metrik (3 bulan setelah rilis)

Angka berikut adalah target awal yang perlu divalidasi.

| Tujuan | Metrik | Target |
|---|---|---|
| Onboarding cepat | Waktu dari daftar sampai rekomendasi pertama | < 5 menit |
| Aktivasi | Pengguna dengan CV, preferensi, dan Telegram terhubung | ≥ 60% |
| Relevansi | Rekomendasi yang disetujui atau disimpan | ≥ 30% |
| Keandalan | Lamaran email yang terkirim tanpa bounce | ≥ 95% |
| Notifikasi | Status terkirim ke Telegram < 1 menit | ≥ 99% |

### 1.3 Di luar cakupan versi 1
Aplikasi mobile native, portal perekrut penuh, tes daring, dan wawancara video.

## 2. Batasan penting: sumber data dan lamar otomatis

Bagian ini menentukan kelayakan produk.

- **Glints:** syarat penggunaannya melarang scraping, robot, dan alat ekstraksi serupa untuk mereproduksi isi situs tanpa izin tertulis ([sumber](https://glints.com/id/about/terms)).
- **JobStreet:** syarat penggunaannya juga melarang data mining, robot, dan screen scraping ([sumber](https://sg.jobstreet.com/terms), versi Singapura; versi Indonesia perlu dicek tim legal). Tersedia SEEK API untuk integrasi mitra yang disetujui ([sumber](https://developer.seek.com/introduction)).
- **Dealls dan platform lain:** ketentuannya belum diperiksa. Anggap tidak diizinkan sampai ada persetujuan tertulis.

**Keputusan produk:**
1. Tidak melakukan scraping tanpa izin.
2. Tidak menyimpan kata sandi atau cookie akun pengguna di platform lain.
3. Tidak menerobos CAPTCHA, OTP, atau proteksi anti-bot.
4. Glints, JobStreet, dan Dealls ditargetkan lewat kemitraan resmi.

### 2.1 Sumber lowongan

| Prioritas | Sumber | Syarat |
|---|---|---|
| 1 | API agregator (Jooble, Careerjet) | Daftar API key; cek kuota, cakupan Indonesia, dan ketentuan tampil |
| 1 | Halaman karier / feed perusahaan | Izin perusahaan atau feed yang memang publik untuk dipakai |
| 1 | Lowongan diinput admin atau perusahaan mitra | Verifikasi perusahaan |
| 2 | Tautan lowongan dikirim pengguna | Hanya untuk dicocokkan dan dibantu lamar oleh pengguna itu |
| 3 | Glints, JobStreet, Dealls, dll. | Perjanjian kemitraan atau API resmi |

API agregator bisa punya kuota kecil dan hanya memberi cuplikan deskripsi. Uji ini sebelum pengembangan penuh.

### 2.2 Tiga mode melamar

| Mode | Kapan dipakai | Cara kerja |
|---|---|---|
| **A. Otomatis via email** | Lowongan mencantumkan email lamaran resmi | Sistem mengirim email berisi surat lamaran dan CV |
| **B. Otomatis via API** | Mitra menyediakan API lamaran | Sistem mengirim lewat API |
| **C. Lamar terbantu** | Lowongan hanya bisa dilamar di situs asal | Bot mengirim tautan, surat lamaran, dan ringkasan jawaban; pengguna menekan kirim sendiri |

Antarmuka harus selalu menampilkan mode tiap lowongan. Lamaran mode C tidak boleh ditandai terkirim sebelum pengguna mengonfirmasi.

## 3. Pengguna

| Peran | Kebutuhan |
|---|---|
| Pelamar (fresh graduate dan profesional) | Hemat waktu, lowongan relevan, status jelas |
| Admin | Mengelola sumber lowongan, memantau antrean, menangani laporan |

## 4. Alur utama

1. Daftar (Google atau email) dan setujui pemrosesan data.
2. Unggah CV PDF.
3. Sistem mengekstrak profil; pengguna memeriksa dan mengoreksi.
4. Isi preferensi.
5. Hubungkan Telegram.
6. Pilih mode kontrol:
   - **Tinjau dulu (default):** setiap lamaran disetujui lewat tombol Telegram.
   - **Otomatis penuh:** hanya untuk skor di atas ambang, dengan batas harian.
7. Sistem mencari, menilai, dan melamar.
8. Status dan detailnya dikirim ke Telegram.

## 5. Kebutuhan fungsional

Prioritas: **P0** wajib untuk MVP, **P1** setelah MVP, **P2** nanti.

### 5.1 Akun

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F-01 | Login Google dan email (magic link) | P0 |
| F-02 | Ubah profil, unduh data, hapus akun | P0 |

### 5.2 Unggah dan baca CV

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F-10 | Hanya PDF, maksimal 10 MB (10.485.760 byte), divalidasi di klien dan server | P0 |
| F-11 | Cek tanda berkas PDF (magic bytes), tolak berkas berkata sandi atau rusak | P0 |
| F-12 | Unggah langsung ke object storage privat lewat presigned URL | P0 |
| F-13 | Ekstrak nama, kontak, pendidikan, pengalaman, keahlian | P0 |
| F-14 | OCR untuk CV hasil pindai | P1 |
| F-15 | Pengguna wajib mengonfirmasi hasil ekstraksi sebelum dipakai | P0 |
| F-16 | Simpan beberapa versi CV, pilih satu yang aktif | P1 |
| F-17 | Skor dan saran perbaikan CV | P2 |

### 5.3 Preferensi

| ID | Kolom | Aturan | Prioritas |
|---|---|---|---|
| F-20 | Minat pekerjaan | Pilih 1–5 kategori atau posisi | P0 |
| F-21 | Range gaji | Minimum dan maksimum (IDR per bulan), min ≤ maks | P0 |
| F-22 | Lokasi | Hingga 5 kota; opsi remote, hybrid, onsite | P0 |
| F-23 | Minimal pengalaman | 0, <1, 1–3, 3–5, >5 tahun | P0 |
| F-24 | Minimal pendidikan | SMA/SMK, D3, D4/S1, S2, S3 | P0 |
| F-25 | Jenis kerja | Penuh waktu, kontrak, magang, lepas | P1 |
| F-26 | Daftar hitam perusahaan (misalnya tempat kerja saat ini) | | P0 |

**Arti "minimal":** pengalaman dan pendidikan diisi sebagai kualifikasi pelamar. Lowongan yang mensyaratkan lebih tinggi dari itu disaring keluar. Label di formulir harus menjelaskan hal ini.

### 5.4 Pencocokan

**Tahap 1, filter wajib:** lowongan masih aktif, bukan duplikat, bukan daftar hitam, lokasi cocok, serta syarat pendidikan dan pengalaman terpenuhi.

**Tahap 2, skor 0–100:**

| Komponen | Bobot |
|---|---|
| Kecocokan keahlian | 35 |
| Kemiripan posisi dan minat (embedding) | 25 |
| Relevansi pengalaman | 20 |
| Gaji | 10 |
| Lokasi dan mode kerja | 10 |

- Gaji tidak dicantumkan: beri nilai netral dan label "Gaji tidak disebutkan".
- Tampilkan alasan kecocokan dan keahlian yang kurang.
- Ambang awal: rekomendasi ≥ 60, otomatis penuh ≥ 80.
- Umpan balik "tidak relevan" dipakai untuk memperbaiki bobot.

### 5.5 Mesin lamaran

| ID | Kebutuhan | Prioritas |
|---|---|---|
| F-30 | Surat lamaran disesuaikan per lowongan, bahasa mengikuti lowongan | P0 |
| F-31 | AI dilarang mengarang pengalaman, keahlian, atau gelar | P0 |
| F-32 | Maksimal 1 lamaran per pengguna per lowongan (idempoten) | P0 |
| F-33 | Batas harian default 10, dapat diturunkan atau dijeda | P0 |
| F-34 | Alamat balasan unik per lamaran untuk menangkap respons perekrut, lalu diteruskan ke pengguna | P0 |
| F-35 | Gagal kirim: ulang maksimal 3 kali, lalu beri tahu pengguna | P0 |
| F-36 | Simpan salinan persis yang dikirim (surat dan versi CV) | P0 |
| F-37 | Deteksi lowongan mencurigakan (minta biaya, email tidak wajar) dan blokir otomatis | P0 |

### 5.6 Status lamaran

```mermaid
stateDiagram-v2
    [*] --> MenungguPersetujuan
    MenungguPersetujuan --> Antre: disetujui
    MenungguPersetujuan --> Dibatalkan: dilewati
    Antre --> Terkirim
    Antre --> Gagal
    Terkirim --> Diproses
    Terkirim --> Ditolak
    Diproses --> Diterima
    Diproses --> Ditolak
```

| Sumber status | Penanganan |
|---|---|
| API atau webhook mitra | Diperbarui otomatis |
| Email balasan ke alamat unik | Diklasifikasi AI (diproses, undangan, ditolak, diterima) |
| Input pengguna di web atau bot | Untuk lamaran mode C atau balasan di luar sistem |

Aturan:
- Keyakinan klasifikasi rendah: tanyakan ke pengguna, jangan ubah status.
- "Diterima" selalu dikonfirmasi pengguna.
- Tidak ada balasan 14 hari: tetap "Terkirim" dengan pengingat. **Jangan** dianggap ditolak.

### 5.7 Bot Telegram

**Menghubungkan akun:** web membuat tautan `t.me/<bot>?start=<token>` (sekali pakai, berlaku 10 menit). Pengguna harus menekan Start karena bot tidak bisa memulai percakapan.

| Perintah | Fungsi |
|---|---|
| `/start` | Menghubungkan akun |
| `/lowongan` | Rekomendasi terbaru |
| `/status` | Daftar lamaran dan statusnya |
| `/detail <id>` | Rincian satu lamaran |
| `/preferensi` | Ringkasan dan tautan ubah |
| `/jeda`, `/lanjut` | Menghentikan atau melanjutkan lamar otomatis |
| `/putus` | Memutus akun |
| `/bantuan` | Daftar perintah |

Tombol: **Lamar**, **Lewati**, **Lihat surat**, **Sudah saya lamar**.

Contoh notifikasi:

```
🟡 Lamaran diproses
Posisi    : Frontend Developer
Perusahaan: PT Contoh Digital
Dilamar   : 14 Des 2026 (email)
Detail    : Diundang wawancara daring
Jadwal    : 18 Des 2026, 10.00 WIB
Langkah   : Balas email undangan sebelum 17 Des
[Lihat detail]
```

Label status: 🟡 diproses, 🔴 ditolak, 🟢 diterima. Alasan penolakan hanya ditampilkan bila perusahaan memberikannya. Ada jam tenang 21.00–07.00 sesuai zona waktu pengguna dan opsi ringkasan harian.

### 5.8 Halaman web

| Rute | Isi |
|---|---|
| `/` | Landing page |
| `/onboarding` | Unggah CV, koreksi profil, preferensi, Telegram |
| `/dashboard` | Ringkasan dan rekomendasi |
| `/lowongan/[id]` | Detail, skor, alasan, mode lamar |
| `/lamaran` | Pelacak status dan linimasa |
| `/pengaturan` | Profil, CV, preferensi, privasi |
| `/admin` | Sumber data, antrean, galat, moderasi |

## 6. Arsitektur teknis

```mermaid
flowchart LR
    U[Pelamar] --> W[Next.js]
    U <--> T[Telegram]
    T --> W
    W --> DB[(Turso)]
    W --> S[(Storage privat)]
    W --> Q[Antrean job]
    Q --> P[Parser CV]
    Q --> I[Pengambil lowongan]
    Q --> M[Pencocokan]
    Q --> A[Pengirim lamaran]
    A <--> E[Layanan email]
    P --> DB
    I --> DB
    M --> DB
    A --> DB
    Q --> T
```

| Lapisan | Pilihan yang disarankan |
|---|---|
| Framework | Next.js (App Router, versi stabil terbaru), TypeScript strict |
| UI | Tailwind CSS, shadcn/ui |
| Database | Turso (libSQL), termasuk pencarian vektor |
| ORM dan validasi | Drizzle ORM, Zod |
| Autentikasi | Auth.js atau Better Auth |
| Berkas | Cloudflare R2 atau S3 (database hanya menyimpan metadata) |
| Antrean dan jadwal | Inngest, Trigger.dev, atau QStash |
| Bot | grammY dengan webhook |
| AI | LLM API dengan keluaran JSON terstruktur, model embedding |
| Email | Resend atau Postmark (keluar dan masuk) |
| Pemantauan | Sentry, log terstruktur |

Catatan: batas ukuran body pada hosting serverless bisa lebih kecil dari 10 MB, sehingga unggahan tidak boleh melewati server aplikasi (lihat F-12).

## 7. Model data

| Tabel | Kolom utama |
|---|---|
| `users` | id, email, name, timezone, created_at |
| `telegram_links` | user_id, chat_id (unik), linked_at, is_active |
| `resumes` | id, user_id, storage_key, size_bytes, sha256, parse_status, is_active |
| `profiles` | user_id, skills_json, experience_years, education_level, embedding |
| `preferences` | user_id, job_titles_json, salary_min, salary_max, locations_json, work_modes_json, min_experience, min_education, apply_mode, daily_limit, score_threshold |
| `job_sources` | id, name, type, permission_ref, is_enabled, last_sync_at |
| `jobs` | id, source_id, external_id, title, company, location, salary_min, salary_max, min_experience, min_education, description, apply_method, apply_target, dedupe_hash, expires_at, embedding |
| `matches` | id, user_id, job_id, score, reasons_json, state |
| `applications` | id, user_id, job_id, resume_id, mode, status, cover_letter, reply_alias, sent_at |
| `application_events` | id, application_id, status, detail, source, confidence, created_at |
| `notifications` | id, user_id, event_id, state, attempts |
| `consents` | id, user_id, type, version, granted_at, revoked_at |

Indeks unik: `applications(user_id, job_id)`, `jobs(source_id, external_id)`, `notifications(event_id)`.

## 8. API

| Metode | Endpoint | Fungsi |
|---|---|---|
| POST | `/api/resumes/upload-url` | Membuat presigned URL |
| POST | `/api/resumes/complete` | Validasi berkas dan mulai parsing |
| GET, PATCH | `/api/profile` | Profil hasil ekstraksi |
| GET, PUT | `/api/preferences` | Preferensi |
| GET | `/api/matches` | Rekomendasi |
| POST | `/api/applications` | Setujui lamaran |
| GET | `/api/applications` | Status dan linimasa |
| POST | `/api/telegram/link-token` | Token tautan Telegram |
| POST | `/api/telegram/webhook` | Pembaruan bot |
| POST | `/api/email/inbound` | Balasan perekrut |

## 9. Keamanan dan privasi

- Patuhi UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi: persetujuan eksplisit, hak akses, koreksi, dan hapus. Tinjau bersama penasihat hukum.
- CV disimpan privat, terenkripsi, dengan URL bertanda tangan berumur pendek. Pindai malware.
- Verifikasi `X-Telegram-Bot-Api-Secret-Token` pada webhook bot dan tanda tangan pada webhook email.
- Periksa kepemilikan data di setiap endpoint; terapkan rate limit.
- Isi CV, deskripsi lowongan, dan email diperlakukan sebagai data tak tepercaya terhadap prompt injection. AI tidak boleh memicu pengiriman sendiri.
- Kirim ke penyedia AI hanya data yang diperlukan; pastikan data tidak dipakai melatih model.
- Telegram hanya berisi ringkasan, tanpa nomor identitas atau berkas CV.
- Hapus akun: data dan berkas terhapus maksimal 30 hari.

## 10. Kebutuhan non-fungsional

| Aspek | Target |
|---|---|
| Performa | LCP < 2,5 detik; respons API p95 < 500 ms (di luar proses AI) |
| Parsing CV | p95 < 60 detik |
| Ketersediaan | 99,5% per bulan |
| Skala awal | 10.000 pengguna, 100.000 lowongan aktif |
| Aksesibilitas | WCAG 2.1 AA, mobile-first |
| Cadangan | Harian, uji pemulihan tiap bulan |

## 11. Kriteria penerimaan MVP

- PDF 10 MB diterima; di atas itu atau bukan PDF ditolak dengan pesan jelas.
- Pengguna dapat mengoreksi hasil ekstraksi sebelum pencocokan.
- Tidak ada rekomendasi yang melanggar filter wajib.
- Lowongan yang sama tidak pernah dilamar dua kali.
- Mode "tinjau dulu" tidak mengirim apa pun tanpa persetujuan.
- `/jeda` menghentikan seluruh pengiriman yang belum berjalan.
- Setiap perubahan status memicu tepat satu notifikasi.
- Semua sumber lowongan aktif memiliki catatan izin (`permission_ref`).

## 12. Rencana rilis

Estimasi untuk 2–3 developer, perlu disesuaikan dengan tim.

| Fase | Durasi | Isi |
|---|---|---|
| 0. Validasi | 2 minggu | Uji API agregator, ajukan kemitraan, tinjauan hukum |
| 1. Fondasi | 3 minggu | Auth, unggah dan parsing CV, preferensi |
| 2. MVP | 4 minggu | Pencocokan, bot, mode A dan C, pelacak status |
| 3. Beta | 3 minggu | Email masuk, klasifikasi, admin, uji 50–100 pengguna |
| 4. Lanjutan | Setelah beta | Mode B, portal perusahaan, paket premium, saran CV |

## 13. Risiko

| Risiko | Mitigasi |
|---|---|
| Lowongan yang bisa dilamar otomatis sedikit | Ukur di fase 0; perkuat mitra perusahaan dan mode C |
| Kemitraan platform besar ditolak atau lama | Jangan jadikan syarat rilis MVP |
| Email lamaran dianggap spam | SPF, DKIM, DMARC, batas harian, pemanasan domain |
| Salah membaca CV atau status | Konfirmasi pengguna dan ambang keyakinan |
| Lowongan palsu | Verifikasi, filter, tombol lapor |
| Biaya AI membengkak | Filter murah dulu, cache, batas per pengguna |

## 14. Pertanyaan terbuka

1. Gratis, freemium, atau berbayar?
2. Hanya Indonesia atau regional?
3. Apakah perusahaan dapat memasang lowongan langsung sejak MVP?
4. Berapa lama CV disimpan bila akun tidak aktif?
