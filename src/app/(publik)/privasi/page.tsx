import type { Metadata } from "next";
import { ContactSection } from "@/components/layout/contact";
import { Prose } from "@/components/layout/prose";

export const metadata: Metadata = { title: "Kebijakan privasi" };

// Draf ini menjelaskan perilaku sistem apa adanya. PRD 9 meminta tinjauan penasihat hukum sebelum rilis.
export default function PrivacyPage() {
  return (
    <Prose title="Kebijakan privasi" updated="16 Desember 2026">
      <h2>Data yang kami simpan</h2>
      <ul>
        <li>Akun: nama, email, dan zona waktu.</li>
        <li>CV: berkas PDF dan isi yang kami baca darinya, yaitu kontak, pendidikan, pengalaman, dan keahlian.</li>
        <li>Preferensi: posisi, range gaji, lokasi, kualifikasi, dan perusahaan yang Anda hindari.</li>
        <li>Lamaran: surat, jawaban, status, dan balasan perusahaan yang masuk ke alamat balasan lamaran Anda.</li>
        <li>Telegram: nomor obrolan dan nama pengguna, bila Anda menghubungkannya.</li>
      </ul>
      <h2>Untuk apa data dipakai</h2>
      <p>
        Untuk mencari lowongan yang cocok, menyusun dan mengirim lamaran yang Anda setujui, serta mengabari perkembangannya. Kami tidak menjual data Anda.
      </p>
      <h2>Kepada siapa data dikirim</h2>
      <ul>
        <li>Perusahaan yang Anda lamar menerima surat dan CV Anda.</li>
        <li>Penyedia AI menerima isi CV, deskripsi lowongan, dan balasan perusahaan, hanya bila Anda mengizinkan bantuan AI.</li>
        <li>Penyedia email, penyimpanan berkas, dan database memproses data atas perintah kami.</li>
        <li>Telegram menerima ringkasan kabar, tanpa berkas CV dan tanpa nomor identitas.</li>
        <li>
          Penyedia data lowongan Himalayas dan Jooble menerima posisi dan kota yang dicari. Actor komunitas Apify menerima URL pencarian JobStreet yang dikonfigurasi admin untuk mengambil lowongan. Nama, kontak, CV, dan alamat IP Anda tidak ikut dikirim ke penyedia tersebut.
        </li>
      </ul>
      <h2>Keamanan</h2>
      <p>
        Berkas CV disimpan privat dan terenkripsi. Tautan untuk membukanya bertanda tangan dan berlaku dua menit. Kami tidak meminta atau menyimpan kata sandi akun Anda di platform lain.
      </p>
      <h2>Berapa lama data disimpan</h2>
      <p>
        Selama akun Anda aktif. Saat akun dihapus, datanya langsung dihapus dari sistem kami dan berkas CV dihapus paling lambat 30 hari kemudian. Email yang sudah diterima perusahaan berada di luar kendali kami.
      </p>
      <h2>Hak Anda</h2>
      <p>
        Sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda dapat mengakses, memperbaiki, mengunduh, dan menghapus data, serta mencabut persetujuan. Semuanya tersedia di halaman Pengaturan.
      </p>
      <ContactSection lead="Pertanyaan soal data pribadi:" />
    </Prose>
  );
}
