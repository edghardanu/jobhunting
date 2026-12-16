import { ChevronDown, ExternalLink, Mail, Plug } from "lucide-react";
import { TrackDot } from "@/components/application/track-dot";
import { LandingDropzone } from "@/components/landing/landing-dropzone";
import { LandingExample } from "@/components/landing/example";

const HOW = [
  { title: "Unggah CV, periksa hasilnya", text: "Kami membaca PDF Anda dan mengisi profil. Anda mengoreksi sebelum datanya dipakai." },
  { title: "Tentukan pekerjaan yang dicari", text: "Posisi, gaji, kota, dan perusahaan yang dihindari. Kami mengurutkan lowongan dari yang paling cocok." },
  { title: "Putuskan dari Telegram", text: "Tekan Lamar, kami yang mengirim. Kabar perusahaan masuk ke obrolan yang sama." },
];

const MODES = [
  { icon: Mail, name: "Otomatis via email", when: "Lowongan mencantumkan email lamaran resmi", who: "Kami mengirim surat dan CV Anda ke email itu" },
  { icon: Plug, name: "Otomatis via mitra", when: "Platform lowongan punya kerja sama resmi dengan kami. Saat ini belum ada", who: "Kami mengirim lewat sistem mitra" },
  { icon: ExternalLink, name: "Lamar di situs asal", when: "Lowongan hanya bisa dilamar di situsnya", who: "Kami menyiapkan surat dan jawaban, Anda yang menekan kirim" },
];

const PRIVACY = [
  ["CV Anda tidak publik", "Berkas disimpan terenkripsi dan hanya dibuka lewat tautan yang berlaku dua menit."],
  ["Tidak meminta kata sandi platform lain", "Kami tidak masuk ke akun Glints, JobStreet, atau platform mana pun atas nama Anda."],
  ["AI hanya dengan izin Anda", "Tanpa izin itu, CV dibaca dan surat disusun di server kami memakai templat."],
  ["Telegram hanya berisi ringkasan", "Tidak ada berkas CV atau nomor identitas di obrolan bot."],
  ["Hapus kapan saja", "Anda bisa mengunduh seluruh data atau menghapus akun di Pengaturan."],
];

const FAQ = [
  ["Apakah ada lamaran yang dikirim tanpa saya tahu?", "Tidak. Secara bawaan setiap lamaran menunggu Anda menekan Lamar. Mode otomatis penuh harus Anda aktifkan sendiri, hanya untuk skor 80 ke atas, dan tetap dibatasi per hari."],
  ["Apakah bisa melamar ke Glints, JobStreet, atau Dealls?", "Belum secara otomatis. Kami tidak mengambil data atau melamar di sana tanpa kerja sama resmi. Anda bisa menambahkan tautan lowongannya sendiri, lalu kami bantu siapkan surat dan jawabannya."],
  ["Dari mana skor kecocokan berasal?", "Dari lima hal: keahlian, posisi, pengalaman, gaji, dan lokasi. Rinciannya selalu bisa dibuka, termasuk keahlian yang masih kurang."],
  ["Apakah AI bisa menambah-nambahi pengalaman saya?", "Surat disusun hanya dari profil yang sudah Anda periksa, lalu dicek lagi terhadap profil itu. Anda juga bisa menyuntingnya sebelum dikirim."],
  ["Bagaimana balasan perusahaan sampai ke saya?", "Setiap lamaran punya alamat balasan sendiri. Balasan yang masuk kami teruskan ke email Anda dan ringkasannya dikirim ke Telegram."],
  ["Kalau tidak ada kabar, apakah artinya ditolak?", "Tidak. Statusnya tetap Terkirim. Setelah 14 hari kami mengingatkan Anda untuk menanyakan kabarnya."],
];

const section = "mx-auto max-w-[1200px] px-4 md:px-6 lg:px-8";

export default function LandingPage() {
  return (
    <>
      <section className={`${section} grid items-center gap-12 pt-10 pb-16 lg:grid-cols-12 lg:gap-16 lg:pt-16 lg:pb-24`}>
        <div className="min-w-0 lg:col-span-7">
          <h1 className="max-w-[18ch] text-hero-sm md:text-hero">Unggah CV sekali, pantau lamaran dari Telegram.</h1>
          <p className="mt-4 mb-7 max-w-[52ch] text-body text-muted">
            Kami mencari lowongan yang cocok dengan CV dan preferensi Anda, mengirim lamarannya setelah Anda setuju, lalu mengabari setiap perkembangannya.
          </p>
          <div id="unggah" className="max-w-xl scroll-mt-8">
            <LandingDropzone />
            <p className="mt-2 text-note text-muted">CV belum dikirim ke mana pun sampai Anda masuk dan menyetujui pemakaian data.</p>
          </div>
        </div>
        <div className="min-w-0 lg:col-span-5">
          <LandingExample />
        </div>
      </section>

      <section aria-labelledby="cara-kerja" className="border-y bg-surface">
        <div className={`${section} py-14`}>
          <h2 id="cara-kerja" className="text-page">
            Cara kerja
          </h2>
          <ol className="mt-8 grid md:grid-cols-3">
            {HOW.map((step, i) => (
              <li key={step.title} className="relative pb-8 pl-9 last:pb-0 md:pt-9 md:pr-8 md:pb-0 md:pl-0">
                {i < HOW.length - 1 && <span aria-hidden className="absolute top-6 bottom-0 left-[9px] border-l-2 border-primary md:top-[9px] md:right-0 md:bottom-auto md:left-6 md:border-t-2 md:border-l-0" />}
                <span className="absolute top-0.5 left-0 md:top-0">
                  <TrackDot state="selesai" />
                </span>
                <h3 className="text-section">{step.title}</h3>
                <p className="mt-1 max-w-[38ch] text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="mode-lamar" className={`${section} py-16`}>
        <h2 id="mode-lamar" className="text-page">
          Cara lamarnya selalu jelas di depan
        </h2>
        <p className="mt-2 max-w-[60ch] text-muted">Tidak semua lowongan bisa dilamar otomatis. Setiap lowongan menyebut caranya sebelum Anda menekan tombol.</p>
        <ul className="panel mt-8 divide-y divide-border">
          {MODES.map(({ icon: Icon, name, when, who }) => (
            <li key={name} className="grid gap-x-8 gap-y-1 px-5 py-5 md:grid-cols-[14rem_1fr_1fr]">
              <p className="flex items-start gap-2.5 text-item">
                <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                {name}
              </p>
              <p className="text-muted">{when}</p>
              <p>{who}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${section} grid gap-x-16 gap-y-14 lg:grid-cols-12`}>
        <div className="lg:col-span-5">
          <h2 className="text-page">Privasi</h2>
          <dl className="mt-6 grid gap-5">
            {PRIVACY.map(([title, text]) => (
              <div key={title}>
                <dt className="text-item">{title}</dt>
                <dd className="text-muted">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="lg:col-span-7">
          <h2 className="text-page">Pertanyaan yang sering muncul</h2>
          <div className="mt-4 divide-y divide-border border-b">
            {FAQ.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 text-item [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform duration-150 group-open:rotate-180" />
                </summary>
                <p className="max-w-[65ch] pb-5 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
