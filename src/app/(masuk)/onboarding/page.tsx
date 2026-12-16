import { and, desc, eq, isNull, ne } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CvStep, PreferenceStep, ProfileStep, TelegramStep } from "@/components/onboarding/onboarding-steps";
import { STEPS, StepTrack } from "@/components/onboarding/step-track";
import { Notice } from "@/components/ui/notice";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { toPreferenceInput, toProfileInput } from "@/lib/forms";
import { getShellState } from "@/lib/queries";

export const metadata: Metadata = { title: "Siapkan akun" };

const INTRO = [
  ["Unggah CV Anda", "Kami membaca isinya supaya Anda tidak perlu mengetik ulang."],
  ["Periksa profil Anda", "Perbaiki yang salah baca. Data ini dipakai di setiap lamaran."],
  ["Pekerjaan seperti apa yang Anda cari?", "Kami hanya menampilkan lowongan yang lokasi dan syaratnya sesuai."],
  ["Terima kabar di Telegram", "Bot hanya bisa mengirim pesan setelah Anda menekan Start."],
] as const;

async function Steps({ searchParams }: { searchParams: Promise<{ langkah?: string | string[] }> }) {
  const user = await requireUser();
  const r = schema.resumes;
  const [{ langkah }, resume, profile, prefs, shell] = await Promise.all([
    searchParams,
    db.query.resumes.findFirst({
      where: and(eq(r.userId, user.id), isNull(r.archivedAt), ne(r.parseStatus, "menunggu_unggah")),
      orderBy: desc(r.createdAt),
    }),
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, user.id) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) }),
    getShellState(user.id),
  ]);

  const read = resume && resume.parseStatus !== "membaca" && profile;
  const reachable = !read ? 1 : !profile.confirmedAt ? 2 : !prefs?.completedAt ? 3 : 4;
  const requested = Number(langkah) || reachable;
  if (user.onboardedAt && !langkah) redirect("/dashboard");
  const step = Math.min(Math.max(1, requested), reachable);
  const [title, intro] = INTRO[step - 1];

  return (
    <>
      <StepTrack current={step} reachable={reachable} />
      <h1 className="mt-8 text-page">{title}</h1>
      <p className="mt-1 mb-6 text-muted">{intro}</p>
      {step === 1 && (
        <CvStep
          key={resume?.id ?? "baru"}
          current={read ? { fileName: resume.fileName } : null}
          readingId={resume?.parseStatus === "membaca" ? resume.id : undefined}
        />
      )}
      {step === 2 && profile && (
        <>
          {resume?.parseStatus === "gagal" && (
            <Notice tone="progress" title="CV tidak terbaca otomatis" className="mb-6">
              {resume.parseError}
            </Notice>
          )}
          <ProfileStep initial={toProfileInput(profile)} currentYear={new Date().getFullYear()} />
        </>
      )}
      {step === 3 && <PreferenceStep initial={toPreferenceInput(prefs ?? null, profile ?? null)} />}
      {step === 4 && <TelegramStep state={shell.telegram} />}
    </>
  );
}

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <Suspense
      fallback={
        <Loading className="grid gap-6">
          <div className="flex gap-4">
            {STEPS.map((s) => (
              <Skeleton key={s} className="h-5 flex-1" />
            ))}
          </div>
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-48 rounded-panel" />
        </Loading>
      }
    >
      <Steps searchParams={searchParams} />
    </Suspense>
  );
}
