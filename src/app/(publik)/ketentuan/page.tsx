import type { Metadata } from "next";
import { Prose } from "@/components/layout/prose";

export const metadata: Metadata = { title: "Ketentuan penggunaan" };

// Draf. Perlu tinjauan penasihat hukum sebelum rilis (PRD 9).
export default function TermsPage() {
  return (
    <Prose title="Ketentuan penggunaan" updated="16 Desember 2026">
      <h2>Layanan ini</h2>
      <p>
        LamarOtomatis membantu Anda menemukan lowongan, menyusun lamaran, mengirimnya bila kanalnya mengizinkan, dan memantau statusnya. Kami bukan pemberi kerja dan tidak menjamin Anda dipanggil atau diterima.
      </p>
      <h2>Tanggung jawab Anda</h2>
      <ul>
        <li>Data di profil dan CV harus benar dan milik Anda sendiri.</li>
        <li>Periksa surat dan jawaban sebelum menyetujui lamaran. Saat mode otomatis penuh aktif, Anda mengizinkan kami mengirim tanpa tinjauan lebih dulu.</li>
        <li>Tautan lowongan yang Anda tambahkan hanya dipakai untuk membantu lamaran Anda sendiri.</li>
      </ul>
      <h2>Batas layanan</h2>
      <ul>
        <li>Paling banyak satu lamaran per lowongan dan 10 lamaran per hari.</li>
        <li>Kami tidak mengambil data dari situs yang melarangnya, tidak masuk ke akun Anda di platform lain, dan tidak menerobos pengaman situs.</li>
        <li>Lowongan bertanda Lamar di situs asal tetap harus Anda kirim sendiri.</li>
      </ul>
      <h2>Lowongan mencurigakan</h2>
      <p>
        Kami menyaring lowongan yang meminta biaya atau data perbankan, tetapi penyaringan ini tidak sempurna. Jangan pernah membayar untuk melamar kerja. Tekan Laporkan bila menemukan lowongan yang janggal.
      </p>
      <h2>Penghentian</h2>
      <p>Anda bisa menjeda layanan atau menghapus akun kapan saja. Kami dapat menutup akun yang dipakai untuk mengirim lamaran palsu atau spam.</p>
    </Prose>
  );
}
