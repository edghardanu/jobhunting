import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Page, PageHeader } from "@/components/layout/page";
import { PreferenceForm } from "@/components/onboarding/preference-form";
import { ProfileReview } from "@/components/onboarding/profile-review";
import { TelegramConnect } from "@/components/onboarding/telegram-connect";
import { PrivacyPanel, ScrollToHash, TimezoneSelect } from "@/components/settings/account-panel";
import { AutomationForm, NotificationToggles } from "@/components/settings/automation-form";
import { CvManager } from "@/components/settings/cv-manager";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { getConsents, requireOnboardedUser } from "@/lib/auth/session";
import { listResumes } from "@/lib/cv/resumes";
import { db, schema } from "@/lib/db/client";
import { formatBytes, formatDate } from "@/lib/format";
import { toPreferenceInput, toProfileInput } from "@/lib/forms";
import { getShellState } from "@/lib/queries";

export const metadata: Metadata = { title: "Pengaturan" };

const SECTIONS = [
  ["profil", "Profil"],
  ["cv", "CV"],
  ["preferensi", "Preferensi"],
  ["otomatis", "Lamar otomatis"],
  ["telegram", "Telegram"],
  ["privasi", "Privasi dan akun"],
] as const;

const Section = ({ id, title, text, children }: { id: string; title: string; text?: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-judul`} className="panel scroll-mt-6 p-4 md:p-6">
    <h2 id={`${id}-judul`} className="text-section">
      {title}
    </h2>
    {text && <p className="mt-1 text-muted">{text}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

async function Settings() {
  const user = await requireOnboardedUser();
  const [profile, prefs, resumes, shell, consents] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.userId, user.id) }),
    db.query.preferences.findFirst({ where: eq(schema.preferences.userId, user.id) }),
    listResumes(user.id),
    getShellState(user.id),
    getConsents(user.id),
  ]);
  if (!profile || !prefs) return null;

  return (
    <div className="grid min-w-0 gap-6">
      <ScrollToHash />
      <LiveRefresh active={resumes.some((r) => r.parseStatus === "membaca")} />
      <Section id="profil" title="Profil" text="Dipakai di surat lamaran dan jawaban formulir.">
        <ProfileReview initial={toProfileInput(profile)} currentYear={new Date().getFullYear()} submitLabel="Simpan profil" />
      </Section>
      <Section id="cv" title="CV">
        <CvManager
          resumes={resumes.map((r) => ({
            id: r.id,
            fileName: r.fileName,
            detail: `${formatBytes(r.sizeBytes)}, diunggah ${formatDate(r.createdAt, user.timezone)}`,
            isActive: r.isActive,
            reading: r.parseStatus === "membaca",
            error: r.parseError,
          }))}
        />
      </Section>
      <Section id="preferensi" title="Preferensi" text="Kami hanya menampilkan lowongan yang lokasi dan syaratnya sesuai.">
        <PreferenceForm initial={toPreferenceInput(prefs, profile)} submitLabel="Simpan preferensi" />
      </Section>
      <Section id="otomatis" title="Lamar otomatis">
        <AutomationForm applyMode={prefs.applyMode} dailyLimit={prefs.dailyLimit} scoreThreshold={prefs.scoreThreshold} paused={Boolean(prefs.pausedAt)} />
      </Section>
      <Section id="telegram" title="Telegram">
        <TelegramConnect state={shell.telegram} />
        <NotificationToggles quietHours={prefs.quietHours} dailyDigest={prefs.dailyDigest} />
      </Section>
      <Section id="privasi" title="Privasi dan akun" text={`Masuk sebagai ${user.email}`}>
        <div className="mb-6">
          <TimezoneSelect value={user.timezone} />
        </div>
        <PrivacyPanel aiAllowed={consents.has("pemrosesan_ai")} />
      </Section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Page>
      <PageHeader title="Pengaturan" />
      <div className="grid items-start gap-8 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <nav aria-label="Bagian pengaturan" className="-mx-4 overflow-x-auto px-4 lg:sticky lg:top-6 lg:mx-0 lg:px-0">
          <ul className="flex min-w-max gap-1 lg:grid">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="inline-flex min-h-11 w-full items-center rounded-control px-3 text-note text-muted -outline-offset-2 hover:bg-hover hover:text-text">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Suspense
          fallback={
            <Loading className="grid gap-6">
              <Skeleton className="h-96 rounded-panel" />
              <Skeleton className="h-48 rounded-panel" />
            </Loading>
          }
        >
          <Settings />
        </Suspense>
      </div>
    </Page>
  );
}
