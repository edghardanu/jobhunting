# DESIGN: LamarOtomatis

Pendamping PRD.md versi 1.0. Berisi arah visual, token, komponen, tata letak halaman, dan desain pesan Telegram.

## 1. Arah desain

Polanya mengikuti website pencari kerja yang sudah akrab (daftar lowongan, filter, panel detail), sehingga pengguna tidak perlu belajar ulang. Pembedanya satu: **Jalur Lamaran**, garis progres yang menunjukkan posisi setiap lamaran, seperti pelacakan paket.

Prinsip:
1. **Status selalu terlihat.** Pengguna tahu apa yang sudah dan belum terkirim.
2. **Jujur soal otomatisasi.** Setiap lowongan menampilkan cara melamarnya sebelum tombol ditekan.
3. **Alasan sebelum angka.** Skor kecocokan selalu disertai penjelasan.
4. **Utamakan ponsel.** Banyak pengguna datang dari Telegram.
5. **Tenang.** Warna kuat hanya untuk aksi utama dan status.

## 2. Token visual

### 2.1 Warna

| Token | Terang | Gelap | Pakai untuk |
|---|---|---|---|
| `--bg` | `#F4F6FB` | `#0F1626` | Latar halaman |
| `--surface` | `#FFFFFF` | `#18213A` | Daftar, panel, dialog |
| `--text` | `#172033` | `#E8ECF6` | Teks utama |
| `--muted` | `#56607A` | `#A5AFC9` | Teks pendukung |
| `--border` | `#DCE1EE` | `#2C3756` | Pemisah |
| `--primary` | `#2547D0` | `#8EA2FF` | Aksi utama, tautan, fokus |
| `--on-primary` | `#FFFFFF` | `#0F1626` | Teks di tombol utama |

### 2.2 Warna status

| Status | Ikon (Lucide) | Teks / latar (terang) | Teks / latar (gelap) |
|---|---|---|---|
| Menunggu persetujuan | `Hand` | `#2547D0` / `#E8ECFD` | `#AFBEFF` / `#202C55` |
| Antre | `Clock` | `#56607A` / `#ECEFF6` | `#C0C8DC` / `#27314C` |
| Terkirim | `Send` | `#2547D0` / `#E8ECFD` | `#AFBEFF` / `#202C55` |
| Diproses | `Hourglass` | `#8A5300` / `#FFF1D6` | `#FFD285` / `#3D2F12` |
| Diterima | `CircleCheck` | `#146C43` / `#E3F4EA` | `#86DCAF` / `#12382A` |
| Ditolak | `CircleX` | `#B3261E` / `#FDE9E7` | `#FFB4AB` / `#47201F` |
| Gagal kirim | `TriangleAlert` | `#B3261E` / `#FDE9E7` | `#FFB4AB` / `#47201F` |
| Dibatalkan | `Ban` | `#56607A` / `#ECEFF6` | `#C0C8DC` / `#27314C` |

Status selalu memakai ikon dan teks, tidak hanya warna.

### 2.3 Tipografi

Satu keluarga: **Plus Jakarta Sans** (cadangan `system-ui, sans-serif`). Bentuknya ramah dan tetap jelas pada ukuran kecil. Angka gaji dan tanggal memakai `font-variant-numeric: tabular-nums`.

| Peran | Ukuran / tinggi baris | Bobot |
|---|---|---|
| Hero | 40/48 (ponsel 30/38) | 800 |
| Judul halaman | 28/36 | 700 |
| Judul bagian | 20/28 | 700 |
| Judul lowongan | 16/24 | 600 |
| Isi | 16/26 | 400 |
| Keterangan | 14/20 | 500 |
| Label kecil | 12/16 | 600 |

Gunakan huruf kapital di awal kalimat saja, tanpa label kapital semua.

### 2.4 Jarak, sudut, dan gerak

- Skala jarak: 4, 8, 12, 16, 24, 32, 48, 64 px.
- Sudut: input dan tombol 8 px, panel 12 px, label status penuh.
- Bayangan hanya untuk elemen melayang (dialog, menu, bottom sheet). Sisanya memakai garis batas.
- Transisi 150–200 ms. Satu animasi khas: titik Jalur Lamaran terisi saat status berubah. Hormati `prefers-reduced-motion`.

## 3. Elemen khas: Jalur Lamaran

```
Ringkas (di daftar)
●━━━━●━━━━◐────○   Diproses
Disetujui  Terkirim  Diproses  Hasil

Lengkap (di detail)
● Disetujui          14 Des, 09.02
┃
● Terkirim via email 14 Des, 09.03   [Lihat surat]
┃
◐ Diproses           15 Des, 14.20   Undangan wawancara
┊
○ Hasil              Menunggu kabar
```

- Titik akhir berubah menjadi centang hijau (diterima) atau silang merah (ditolak).
- Garis putus-putus berarti belum terjadi.
- Setiap titik menyebut sumber kabar: sistem, email perusahaan, atau diisi sendiri.
- Mode lamar terbantu: titik "Terkirim" tetap kosong sampai pengguna menekan "Sudah saya lamar".

## 4. Komponen

### 4.1 Baris lowongan

```
┌────────────────────────────────────────────────────┐
│ [Logo] Frontend Developer                  86% cocok│
│        PT Contoh Digital, Jakarta (hybrid)          │
│        Rp8–11 jt per bulan                          │
│        Cocok: React, TypeScript. Kurang: GraphQL    │
│        ✉ Otomatis via email        [Simpan] [Lamar] │
└────────────────────────────────────────────────────┘
```

Baris dipisah garis tipis dalam satu panel, bukan kartu terpisah. Baris terpilih diberi garis `--primary` di kiri.

### 4.2 Penanda mode lamar

| Mode | Label | Tombol utama |
|---|---|---|
| A / B | Otomatis via email / mitra | **Lamar** |
| C | Lamar di situs asal | **Siapkan lamaran** |

### 4.3 Skor kecocokan
Angka dan batang horizontal. ≥80 "Sangat cocok", 60–79 "Cocok". Ketuk untuk melihat rincian lima komponen dari PRD.

### 4.4 Unggah CV

| Keadaan | Teks |
|---|---|
| Kosong | "Taruh CV di sini atau pilih berkas. PDF, maksimal 10 MB." |
| Mengunggah | Batang progres dan tombol "Batalkan" |
| Membaca | "Membaca CV Anda. Biasanya kurang dari 1 menit." |
| Selesai | "CV terbaca. Periksa datanya." |
| Terlalu besar | "Berkas melebihi 10 MB. Kompres PDF lalu unggah lagi." |
| Bukan PDF | "Hanya PDF yang diterima. Simpan CV sebagai PDF." |
| Terkunci | "PDF berkata sandi. Hapus kata sandinya lalu unggah lagi." |

### 4.5 Kontrol formulir

| Kolom | Komponen |
|---|---|
| Minat pekerjaan | Combobox dengan chip, 1–5 pilihan |
| Range gaji | Dua input Rupiah dan slider ganda |
| Lokasi | Combobox kota dan toggle remote, hybrid, onsite |
| Pengalaman saya | Pilihan tersegmentasi |
| Pendidikan terakhir saya | Select |
| Perusahaan yang dihindari | Input chip |

Label selalu terlihat di atas kolom. Galat muncul di bawah kolom terkait.

### 4.6 Tombol
Primary (satu per area), secondary (bergaris), ghost, dan destructive. Tinggi minimal 44 px di ponsel.

## 5. Tata letak halaman

Grid 12 kolom, lebar maksimum 1200 px. Breakpoint: ponsel < 768, tablet 768–1023, desktop ≥ 1024. Teks rata kiri.

### 5.1 Landing page

```
[Logo]                          [Masuk] [Unggah CV]
┌──────────────────────────┬──────────────────────┐
│ Unggah CV sekali,        │ Contoh Jalur Lamaran │
│ pantau lamaran dari      │ ●━●━◐─○              │
│ Telegram.                │ + notifikasi bot     │
│ [ Area unggah PDF ]      │                      │
└──────────────────────────┴──────────────────────┘
Cara kerja (3 langkah) → Mode lamar → Privasi → FAQ
```

Jangan menampilkan jumlah pengguna, testimoni, atau logo mitra sebelum datanya nyata.

### 5.2 Onboarding

Empat langkah: Unggah CV, Periksa profil, Preferensi, Hubungkan Telegram. Ada indikator langkah, simpan otomatis, dan tombol kembali. Langkah Telegram menampilkan tombol "Buka Telegram" di ponsel dan QR di desktop.

### 5.3 Dashboard dan lowongan (desktop)

```
┌────────┬───────────────────────────────────────────┐
│ Beranda│ 2 lamaran menunggu persetujuan   [Tinjau] │
│Lowongan├──────────┬───────────────┬────────────────┤
│ Lamaran│ Filter   │ Daftar        │ Detail         │
│ Atur   │ Gaji     │ lowongan      │ Skor & alasan  │
│        │ Lokasi   │               │ Deskripsi      │
│ [Jeda] │ Mode     │               │ [Lamar]        │
└────────┴──────────┴───────────────┴────────────────┘
```

Di ponsel: navigasi bawah, filter di bottom sheet, detail di layar penuh, tombol aksi menempel di bawah.

### 5.4 Lamaran

Tab: Semua, Perlu tindakan, Diproses, Diterima, Ditolak. Setiap baris berisi posisi, perusahaan, Jalur Lamaran ringkas, dan waktu pembaruan.

### 5.5 Pengaturan dan admin
Pengaturan: profil, CV, preferensi, mode otomatis dan batas harian, Telegram, privasi. Admin: tabel padat untuk sumber data, antrean, galat, dan laporan.

## 6. Desain pesan Telegram

**Persetujuan lamaran**
```
Lowongan baru, 86% cocok
Frontend Developer di PT Contoh Digital
Jakarta (hybrid), Rp8–11 jt
Alasan: React dan TypeScript sesuai
Cara lamar: otomatis via email

[ Lamar ] [ Lewati ]
[ Lihat surat ]
```

**Diterima**
```
🟢 Lamaran diterima
Frontend Developer di PT Contoh Digital
Detail: penawaran dikirim lewat email
Langkah: balas sebelum 22 Des

[ Lihat detail ]
```

**Ditolak**
```
🔴 Belum lolos
Data Analyst di PT Contoh Data
Alasan: tidak disebutkan perusahaan

[ Lihat lowongan serupa ]
```

Aturan: satu pesan satu kejadian, maksimal sekitar 8 baris, tombol sebaris paling banyak dua, tanpa data pribadi sensitif.

## 7. Keadaan layar dan gaya bahasa

| Keadaan | Tampilan |
|---|---|
| Memuat | Skeleton sesuai bentuk konten |
| Belum ada lowongan | "Belum ada yang cocok. Coba tambah lokasi atau longgarkan range gaji." |
| Belum ada lamaran | "Belum ada lamaran." + tombol "Lihat lowongan" |
| Telegram terputus | Banner "Notifikasi berhenti" + "Hubungkan lagi" |
| Otomatis dijeda | Banner "Lamar otomatis dijeda" + "Lanjutkan" |
| Gagal kirim | "Email tidak terkirim." + "Kirim ulang" |

Sapa pengguna dengan "Anda", gunakan kalimat pendek dan kata kerja jelas. Nama aksi konsisten: Lamar, Lewati, Jeda, Lanjutkan.

## 8. Aksesibilitas

- Target WCAG 2.1 AA, kontras teks minimal 4,5:1 (verifikasi token saat implementasi).
- Fokus keyboard: garis 2 px `--primary` dengan jarak 2 px.
- Target sentuh minimal 44 × 44 px.
- Jalur Lamaran memakai daftar berurutan (`<ol>`) dengan teks status untuk pembaca layar.
- Perubahan progres unggah diumumkan lewat `aria-live`.

## 9. Implementasi

Tailwind CSS v4 dan shadcn/ui.

```css
@import "tailwindcss";

:root {
  --bg: #F4F6FB; --surface: #FFFFFF; --text: #172033;
  --muted: #56607A; --border: #DCE1EE;
  --primary: #2547D0; --on-primary: #FFFFFF;
  color-scheme: light;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0F1626; --surface: #18213A; --text: #E8ECF6;
    --muted: #A5AFC9; --border: #2C3756;
    --primary: #8EA2FF; --on-primary: #0F1626;
    color-scheme: dark;
  }
}
@theme inline {
  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-text: var(--text);
  --color-muted: var(--muted);
  --color-border: var(--border);
  --color-primary: var(--primary);
  --color-on-primary: var(--on-primary);
  --font-sans: "Plus Jakarta Sans", system-ui, sans-serif;
}
```

```
src/components/
  ui/            # shadcn
  job/           # JobRow, JobDetail, MatchScore, ApplyModeBadge
  application/   # ApplicationTrack, StatusBadge
  onboarding/    # CvDropzone, ProfileReview, PreferenceForm, TelegramConnect
```
