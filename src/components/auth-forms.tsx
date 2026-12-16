"use client";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CheckboxRow } from "@/components/ui/checkbox";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, messageOf } from "@/lib/api";
import { authClient } from "@/lib/auth/client";

const CALLBACK = "/dashboard";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5">
      <path fill="#4285F4" d="M23 12.27c0-.82-.07-1.6-.21-2.36H12v4.47h6.17a5.28 5.28 0 0 1-2.29 3.46v2.88h3.7c2.17-2 3.42-4.94 3.42-8.45Z" />
      <path fill="#34A853" d="M12 23.5c3.1 0 5.7-1.03 7.58-2.78l-3.7-2.88a6.9 6.9 0 0 1-10.3-3.62H1.77v2.97A11.5 11.5 0 0 0 12 23.5Z" />
      <path fill="#FBBC05" d="M5.58 14.22a6.9 6.9 0 0 1 0-4.43V6.8H1.77a11.5 11.5 0 0 0 0 10.4l3.8-2.98Z" />
      <path fill="#EA4335" d="M12 5.07c1.69 0 3.2.58 4.4 1.72l3.28-3.28A11.5 11.5 0 0 0 1.77 6.8l3.81 2.98A6.86 6.86 0 0 1 12 5.07Z" />
    </svg>
  );
}

export function SignInForm({ google, localOutbox, pendingCv }: { google: boolean; localOutbox: boolean; pendingCv: boolean }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string>();

  const sendLink = async (event: FormEvent) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Isi email yang benar, misalnya nama@email.com.");
    setBusy("email");
    setError(undefined);
    const { error: failure } = await authClient.signIn.magicLink({ email: email.trim(), callbackURL: CALLBACK, errorCallbackURL: "/masuk" });
    setBusy(null);
    if (failure) return setError(failure.status === 429 ? "Terlalu banyak permintaan tautan. Coba lagi dalam satu jam." : "Tautan tidak terkirim. Coba lagi sebentar lagi.");
    setSentTo(email.trim());
  };

  const withGoogle = async () => {
    setBusy("google");
    setError(undefined);
    const { error: failure } = await authClient.signIn.social({ provider: "google", callbackURL: CALLBACK, errorCallbackURL: "/masuk" });
    if (failure) {
      setBusy(null);
      setError("Login Google gagal. Coba lagi, atau masuk lewat email.");
    }
  };

  if (sentTo) {
    return (
      <div className="grid gap-4" role="status">
        <MailCheck aria-hidden className="size-8 text-primary" />
        <div>
          <h1 className="text-page">Periksa email Anda</h1>
          <p className="mt-2">
            Kami mengirim tautan masuk ke <strong>{sentTo}</strong>. Tautannya berlaku 15 menit.
            {pendingCv && " Buka di peramban ini supaya CV yang tadi dipilih ikut terunggah."}
          </p>
        </div>
        {localOutbox && (
          <p>
            Mode lokal: emailnya ada di{" "}
            <Link href="/dev/kotak-keluar" className="link">
              kotak keluar lokal
            </Link>
            .
          </p>
        )}
        <Button variant="secondary" className="justify-self-start" onClick={() => setSentTo(null)}>
          Pakai email lain
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-page">Masuk atau daftar</h1>
        <p className="mt-1 text-muted">
          {pendingCv ? "CV Anda sudah dipilih. Masuk dulu supaya bisa kami baca." : "Tanpa kata sandi. Akun baru dibuat otomatis."}
        </p>
      </div>
      {google && (
        <>
          <Button variant="secondary" size="lg" onClick={withGoogle} busy={busy === "google"}>
            {busy !== "google" && <GoogleIcon />}
            Lanjutkan dengan Google
          </Button>
          <p className="flex items-center gap-3 text-note text-muted before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">atau</p>
        </>
      )}
      <form onSubmit={sendLink} noValidate className="grid gap-4">
        <Field label="Email" error={error}>
          {(c) => <Input {...c} type="email" name="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Button type="submit" size="lg" busy={busy === "email"}>
          Kirim tautan masuk
        </Button>
      </form>
    </div>
  );
}

/** Persetujuan eksplisit sebelum data apa pun diproses (PRD 9). */
export function ConsentForm() {
  const router = useRouter();
  const [data, setData] = useState(false);
  const [ai, setAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!data) return setError("Centang persetujuan pertama untuk melanjutkan.");
    setBusy(true);
    setError(undefined);
    try {
      await api("/api/consents", "POST", { type: "pemrosesan_data", granted: true });
      await api("/api/consents", "POST", { type: "pemrosesan_ai", granted: ai });
      router.push("/onboarding");
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="panel grid divide-y divide-border">
        <div className="p-4 md:p-5">
          <CheckboxRow checked={data} onChange={(e) => setData(e.target.checked)}>
            <span className="font-semibold">Saya setuju data saya diproses (wajib)</span>
          </CheckboxRow>
          <p className="ml-8 text-note text-muted">
            CV, profil, dan preferensi dipakai untuk mencari lowongan, menyusun lamaran, dan mengirimnya ke perusahaan yang Anda setujui.
          </p>
        </div>
        <div className="p-4 md:p-5">
          <CheckboxRow checked={ai} onChange={(e) => setAi(e.target.checked)}>
            <span className="font-semibold">Saya mengizinkan bantuan AI (opsional)</span>
          </CheckboxRow>
          <p className="ml-8 text-note text-muted">
            Isi CV, deskripsi lowongan, dan balasan perusahaan dikirim ke penyedia AI untuk dibaca dan disusun menjadi surat. Tanpa izin ini, kami memakai pembaca otomatis dan templat di server kami.
          </p>
        </div>
      </div>
      {error && <FieldError>{error}</FieldError>}
      <p className="text-note text-muted">
        Anda bisa mencabut persetujuan, mengunduh data, atau menghapus akun kapan saja di Pengaturan. Baca{" "}
        <Link href="/privasi" className="link">
          kebijakan privasi
        </Link>{" "}
        dan{" "}
        <Link href="/ketentuan" className="link">
          ketentuan
        </Link>
        .
      </p>
      <Button type="submit" size="lg" className="justify-self-start" busy={busy}>
        Setuju dan lanjutkan
      </Button>
    </form>
  );
}
