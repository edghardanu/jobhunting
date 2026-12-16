# LamarOtomatis

Website pencarian kerja: pelamar mengunggah CV PDF dan mengisi preferensi, sistem mencari lowongan yang cocok, melamar bila kanalnya mengizinkan, lalu mengirim kabar lewat Telegram.

Kebutuhan produk ada di [PRD.md](PRD.md), arah visual di [DESIGN.md](DESIGN.md).

## Menjalankan di komputer sendiri

Perlu Node.js 20.9 atau lebih baru.

```bash
npm install
npm run setup     # membuat .env.local bila belum ada, migrasi, dan data awal
npm run dev       # http://localhost:3000
npm run worker    # terminal kedua: jadwal dan antrean
```

`npm run setup` menulis ke database yang tertera di `TURSO_DATABASE_URL`. Nilai bawaannya berkas lokal `data/local.db`.

### Mode lokal

Dengan `LOCAL_MODE=true` dan `APP_URL` di localhost, layanan yang kuncinya belum diisi diganti adaptor lokal:

| Layanan | Pengganti lokal |
|---|---|
| Email dan Telegram | Masuk ke halaman `/dev/kotak-keluar`. Di sana Anda bisa membuka tautan masuk, menekan tombol bot, mengetik perintah bot, dan membalas sebagai perusahaan. |
| AI dan embedding | Aturan lokal. Pembacaan CV dan klasifikasi balasan lebih sederhana daripada dengan Claude. |

Mode lokal tidak pernah aktif bila `APP_URL` bukan localhost.

### Lowongan contoh

Data awal untuk berkas lokal berisi 28 lowongan dari perusahaan fiktif. Dua di antaranya sengaja mencurigakan, untuk memperlihatkan pemblokiran otomatis. Pada database selain berkas lokal, lowongan contoh hanya ditambahkan bila diminta:

```bash
npm run db:seed -- --contoh
```

### Admin

Isi `ADMIN_EMAILS` dengan email yang Anda pakai untuk masuk, lalu buka `/admin`.

## Skrip

| Perintah | Fungsi |
|---|---|
| `npm run setup` | Membuat `.env.local` bila belum ada, migrasi, dan data awal |
| `npm run dev`, `npm run build`, `npm start` | Server pengembangan, build, server produksi |
| `npm run worker` | Memanggil jadwal tiap 30 detik |
| `npm run db:generate` | Membuat migrasi setelah skema berubah |
| `npm run db:migrate` | Menjalankan migrasi. Wajib setiap kali ada berkas baru di `drizzle/` |
| `npm run db:seed` | Mengisi sumber lowongan bawaan |
| `npm run bot:poll` | Bot Telegram sungguhan dari localhost |
| `npm run bot:webhook` | Mendaftarkan webhook bot ke `APP_URL`. Tambahkan `-- --hapus` untuk mencabutnya |
| `npm run typecheck`, `npm run lint`, `npm test` | Pemeriksaan tipe, lint, uji unit dan integrasi |
| `npm run e2e` | Uji browser. Jalankan `npm run build` lebih dulu |

Uji otomatis memakai database sendiri dan tidak memanggil layanan luar, apa pun isi `.env.local`. Uji browser memakai Google Chrome yang terpasang; di CI memakai Chromium dari `npx playwright install chromium`.

## Memasang layanan

Semua variabel dijelaskan di [.env.example](.env.example).

### Turso

Isi `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`, lalu jalankan `npm run db:migrate` dan `npm run db:seed`.

### Login Google

Daftarkan redirect URI `{APP_URL}/api/auth/callback/google`, lalu isi `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.

### Penyimpanan CV

Secara bawaan CV disimpan di database (tabel `file_parts`), jadi tidak ada layanan tambahan yang perlu dipasang. Berkas dikirim per potongan 2 MB karena Vercel membatasi isi permintaan sekitar 4,5 MB, dan setiap potongan dienkripsi AES-256-GCM.

- Kunci enkripsinya diturunkan dari `BETTER_AUTH_SECRET`. Bila nilainya diganti, CV yang sudah tersimpan tidak bisa dibaca lagi. Lingkungan yang memakai database yang sama harus memakai nilai yang sama.
- Satu pengguna bisa menyimpan sampai 10 CV masing-masing 10 MB, jadi pantau kuota database.

**Cloudflare R2 atau S3 (opsional).** Sesuai saran PRD untuk skala besar. Bila variabel `S3_*` terisi, CV baru disimpan di sana. CV yang sudah ada di database tidak ikut dipindahkan, jadi tentukan pilihan sebelum ada pengguna.

1. Buat bucket privat dan isi variabel `S3_*`. Untuk AWS S3, isi juga `S3_SSE=AES256`.
2. Browser mengunggah langsung ke bucket, jadi izinkan CORS dari domain aplikasi:

```json
[
  {
    "AllowedOrigins": ["https://domainanda.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["content-type", "x-amz-server-side-encryption"],
    "MaxAgeSeconds": 3600
  }
]
```

`S3_ENDPOINT` ikut masuk ke Content-Security-Policy saat build, jadi isi sebelum menjalankan `npm run build`.

Pemindaian malware aktif bila `CLAMAV_HOST` mengarah ke clamd. Tanpa itu, yang diperiksa hanya struktur PDF dan konten aktif di dalamnya.

### Email (Resend)

1. Verifikasi domain pengirim (SPF, DKIM, DMARC), lalu isi `RESEND_API_KEY` dan `EMAIL_FROM_ADDRESS`.
2. Aktifkan email masuk untuk domain balasan dan isi `EMAIL_REPLY_DOMAIN`. Setiap lamaran punya alamat balasan sendiri di domain ini.
3. Buat webhook ke `{APP_URL}/api/email/inbound` untuk `email.received`, `email.bounced`, `email.failed`, dan `email.suppressed`. Isi `RESEND_WEBHOOK_SECRET`.

Naikkan volume kirim domain baru secara bertahap supaya tidak dianggap spam.

### Telegram

1. Buat bot di @BotFather, lalu isi `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_BOT_USERNAME`. `TELEGRAM_WEBHOOK_SECRET` adalah kunci acak buatan sendiri.
2. Di localhost jalankan `npm run bot:poll`. Untuk situs yang sudah online, daftarkan webhook sekali. Tanpa ini bot tidak membalas apa pun:

```bash
APP_URL=https://domainanda.com npm run bot:webhook
```

`TELEGRAM_WEBHOOK_SECRET` di komputer dan di server harus sama. Satu bot hanya bisa dipakai di satu tempat: selama webhook aktif, `bot:poll` menolak berjalan.

### AI (Claude)

Dipakai untuk membaca CV (termasuk hasil pindai), menulis surat, dan mengklasifikasi balasan.

- Di komputer sendiri: `ant auth login`, lalu isi `AI_PROVIDER=anthropic`.
- Di server: isi `ANTHROPIC_API_KEY`.

`AI_DAILY_LIMIT` membatasi panggilan per pengguna per hari. Data pengguna hanya dikirim bila ia menyetujui pemrosesan AI; tanpa persetujuan, aturan lokal yang dipakai. Bila Claude menolak sebuah permintaan, API mengalihkannya ke model Claude lain lewat parameter `fallbacks`.

Embedding memakai Voyage bila `VOYAGE_API_KEY` terisi, selain itu embedding lokal.

### Jadwal

Panggil `POST {APP_URL}/api/cron/tick` tiap menit dengan header `Authorization: Bearer <CRON_SECRET>`. QStash atau cron biasa bisa dipakai.

[vercel.json](vercel.json) sudah memanggilnya sekali sehari pukul 05.00 WIB, batas paket gratis Vercel. Itu cukup untuk menarik lowongan, asalkan `CRON_SECRET` terisi di Vercel. Untuk pengingat dan pengiriman yang tepat waktu, tetap pasang pemicu tiap menit.

## Sumber lowongan

Sumber hanya bisa aktif bila punya catatan izin (`permission_ref`); aturan ini juga dijaga di database. Tidak ada scraping. Glints, JobStreet, dan Dealls tercantum sebagai kemitraan yang nonaktif.

| Sumber | Cara memakai |
|---|---|
| Input admin | Formulir di `/admin` |
| Tautan pengguna | Pengguna mengisi data lowongan dari tautannya sendiri. Hanya terlihat oleh pengirimnya |
| Himalayas | Aktif sejak `npm run db:seed`, tanpa kunci. Lowongan remote yang terbuka untuk Indonesia: 60 terbaru ditambah pencarian per posisi yang diminati pengguna |
| Jobicy | Aktif sejak `npm run db:seed`, tanpa kunci. Lowongan remote untuk seluruh dunia dan Asia Pasifik |
| Jooble | Lowongan lokal per kota. Daftar kunci gratis di [id.jooble.org](https://id.jooble.org/api/about), isi `JOOBLE_API_KEY`, lalu `npm run db:seed` |
| Careerjet | Nonaktif. Syaratnya melarang menyimpan lowongan ke database sendiri dan mewajibkan IP server tetap. Perlu izin tertulis dulu, lalu isi `CAREERJET_API_KEY`, aktifkan di `/admin`, dan sebutkan di halaman privasi |
| Feed perusahaan | Ditambahkan di `/admin`: Greenhouse, Lever, atau JSON |

Syarat [Himalayas](https://himalayas.app/terms) dan [Jobicy](https://jobi.cy/apidocs) yang dijaga kode, jadi jangan dihapus:

- Nama sumber tampil dengan tautan di halaman lowongan dan pesan Telegram.
- Lamaran selalu diarahkan ke tautan asli (mode terbantu), walau deskripsinya memuat alamat email.
- Penarikan terjadwal tiap 6 jam.
- Lowongan yang kedaluwarsa dihapus, kecuali yang sudah menjadi riwayat lamaran pengguna.

Gaji dalam mata uang asing ditampilkan apa adanya dan tidak dibandingkan dengan range gaji pengguna. Lowongan berkonten dewasa diblokir.

Feed JSON berupa array, dilayani lewat https:

```json
[
  {
    "id": "fe-01",
    "title": "Frontend Developer",
    "company": "PT Contoh Digital",
    "location": "Jakarta Selatan",
    "description": "Deskripsi lengkap",
    "url": "https://contoh.example/karier/fe-01",
    "apply_email": "karier@contoh.example",
    "salary_min": 8000000,
    "salary_max": 11000000,
    "work_mode": "hybrid",
    "job_type": "penuh_waktu",
    "min_experience": 2,
    "min_education": "s1",
    "posted_at": "2026-12-14",
    "expires_at": "2027-01-14"
  }
]
```

Yang wajib hanya `id`, `title`, dan `company`. Pilihan nilainya:

- `work_mode`: `remote`, `hybrid`, `onsite`
- `job_type`: `penuh_waktu`, `kontrak`, `magang`, `lepas`
- `min_education`: `sma`, `d3`, `s1`, `s2`, `s3`

Lowongan dengan `apply_email` dilamar otomatis lewat email. Selain itu memakai mode terbantu.

## Susunan kode

```
src/app/            halaman dan endpoint
src/components/     ui, job, application, onboarding, settings, admin, landing
src/lib/
  applications/     aturan status, surat, pengiriman, adaptor mitra
  matching/         filter wajib dan skor
  jobs/             penarikan, normalisasi, deteksi penipuan
  cv/               pemeriksaan dan pembacaan PDF
  notifications/    jam tenang, ringkasan harian, pengiriman
  telegram/         bot dan pesan
  queue/            antrean dan jadwal
drizzle/            migrasi
tests/              unit, integration, e2e
```

**Antrean memakai tabel `queue_jobs`**, bukan Inngest, Trigger.dev, atau QStash seperti saran PRD. Alasannya: lamaran, riwayat status, dan tugas pengirimannya tersimpan dalam satu transaksi, sehingga tidak ada lamaran yang tercatat tetapi tidak terkirim. QStash tetap bisa dipakai sebagai pemicu jadwal.

**Menambah mitra mode B:** daftarkan adaptor dengan `registerPartner` di [src/lib/applications/partners.ts](src/lib/applications/partners.ts). Selama belum ada adaptor, lowongan bermetode API memakai mode terbantu.

## Sebelum dibuka untuk umum

- Halaman privasi dan ketentuan adalah draf. Tinjau bersama penasihat hukum, dan isi `CONTACT_EMAIL`.
- Jawab pertanyaan terbuka di PRD bagian 14, terutama lama penyimpanan CV untuk akun yang tidak aktif. Belum ada penghapusan otomatis untuk kasus itu.
- Uji kuota, cakupan, dan ketentuan tampil Jooble.
- Aktifkan cadangan harian database dan uji pemulihannya tiap bulan.
- Isi `SENTRY_DSN` dan pantau `/admin`, yang juga menampilkan metrik PRD bagian 1.2.

## Yang belum dibuat

- Pengiriman lewat API mitra (mode B): baru antarmukanya, menunggu mitra.
- Portal perusahaan, paket berbayar, serta skor dan saran perbaikan CV (F-17), yang dijadwalkan setelah beta.
