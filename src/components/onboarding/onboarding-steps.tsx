"use client";
import { ArrowLeft, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import type { PreferenceInput, ProfileInput } from "@/lib/validation";
import { CvDropzone } from "./cv-dropzone";
import { PreferenceForm } from "./preference-form";
import { ProfileReview } from "./profile-review";
import { TelegramConnect, type TelegramState } from "./telegram-connect";

const Back = ({ step }: { step: number }) => (
  <Button asChild variant="ghost" className="-ml-4">
    <Link href={`/onboarding?langkah=${step}`}>
      <ArrowLeft aria-hidden />
      Kembali
    </Link>
  </Button>
);

function useGoTo() {
  const router = useRouter();
  return (step: number) => {
    router.push(`/onboarding?langkah=${step}`);
  };
}

export function CvStep({ current, readingId }: { current: { fileName: string } | null; readingId?: string }) {
  const goTo = useGoTo();
  const [replace, setReplace] = useState(false);
  if (current && !replace && !readingId) {
    return (
      <div className="grid gap-5">
        <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
          <span className="inline-flex min-w-0 items-center gap-3 text-item">
            <FileText aria-hidden className="size-5 shrink-0 text-primary" />
            <span className="truncate">{current.fileName}</span>
          </span>
          <Button variant="secondary" onClick={() => setReplace(true)}>
            Ganti CV
          </Button>
        </div>
        <Button size="lg" className="justify-self-start" onClick={() => goTo(2)}>
          Lanjut periksa profil
        </Button>
      </div>
    );
  }
  return <CvDropzone resumePending readingId={readingId} onRead={() => goTo(2)} />;
}

export function ProfileStep({ initial, currentYear }: { initial: ProfileInput; currentYear: number }) {
  const goTo = useGoTo();
  return (
    <>
      <ProfileReview initial={initial} currentYear={currentYear} submitLabel="Data sudah benar, lanjut" autosave onSaved={() => goTo(3)} />
      <div className="mt-4">
        <Back step={1} />
      </div>
    </>
  );
}

export function PreferenceStep({ initial }: { initial: PreferenceInput }) {
  const goTo = useGoTo();
  return (
    <>
      <PreferenceForm initial={initial} submitLabel="Simpan dan lanjut" autosave onSaved={() => goTo(4)} />
      <div className="mt-4">
        <Back step={2} />
      </div>
    </>
  );
}

export function TelegramStep({ state }: { state: TelegramState }) {
  const { run, busy, router } = useAction();
  const finish = async () => {
    const ok = await run("selesai", () => api("/api/onboarding/complete", "POST"), { refresh: false });
    if (ok) router.push("/dashboard");
  };
  const linked = state === "terhubung";
  return (
    <>
      <div className="panel p-5 md:p-6">
        <TelegramConnect state={state} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button size="lg" variant={linked ? "primary" : "secondary"} onClick={finish} busy={busy("selesai")}>
          {linked ? "Lihat rekomendasi" : "Nanti saja, lihat rekomendasi"}
        </Button>
        <Back step={3} />
      </div>
    </>
  );
}
