import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotInput, BotKeyboard, ReplyAsCompany } from "@/components/dev/outbox-tools";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Page, PageHeader } from "@/components/layout/page";
import { getSessionUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db/client";
import { features, localMode } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { usesLocalBot } from "@/lib/telegram/transport";

export const metadata: Metadata = { title: "Kotak keluar lokal", robots: { index: false } };

type Meta = { keyboard?: { text: string; callback_data?: string; url?: string }[][] | null; messageId?: number; replyTo?: string | null; attachments?: { name: string }[] };

/** Teks pesan bot hanya memakai tag b dan pre yang dibuat sistem. Isi lainnya sudah di-escape. */
function BotText({ html }: { html: string }) {
  const plain = html.replace(/<\/?(?:b|pre)>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  return <p className={`break-words whitespace-pre-wrap ${html.includes("<pre>") ? "font-mono text-note" : ""}`}>{linkify(plain)}</p>;
}

const linkify = (text: string) =>
  text.split(/(https?:\/\/\S+)/).map((part, i) =>
    part.startsWith("http") ? (
      <a key={i} href={part} className="link break-all">
        {part}
      </a>
    ) : (
      part
    ),
  );

async function Outbox() {
  const user = await getSessionUser();
  if (!localMode) notFound();
  const [emails, messages] = await Promise.all(
    (["email", "telegram"] as const).map((channel) =>
      db.query.localOutbox.findMany({ where: eq(schema.localOutbox.channel, channel), orderBy: desc(schema.localOutbox.createdAt), limit: 30 }),
    ),
  );
  return (
    <div className="grid items-start gap-8 lg:grid-cols-2">
      <LiveRefresh active every={4000} max={200} />
      <section>
        <h2 className="mb-3 text-section">Email</h2>
        {features.email && <p className="mb-3 text-note text-muted">RESEND_API_KEY sudah diisi, jadi email baru dikirim sungguhan dan tidak tercatat di sini.</p>}
        {emails.length ? (
          <ul className="grid gap-3">
            {emails.map((mail) => {
              const meta = (mail.meta ?? {}) as Meta;
              return (
                <li key={mail.id} className="panel p-4">
                  <p className="text-item">{mail.subject}</p>
                  <p className="text-note text-muted">
                    Ke {mail.recipient}, <span className="tabular">{formatDateTime(mail.createdAt)}</span>
                  </p>
                  {meta.attachments?.length ? <p className="text-note text-muted">Lampiran: {meta.attachments.map((a) => a.name).join(", ")}</p> : null}
                  <div className="mt-3 max-h-72 overflow-y-auto break-words whitespace-pre-line">{linkify(mail.body)}</div>
                  {user && meta.replyTo?.startsWith("lamaran-") && <ReplyAsCompany emailId={mail.id} />}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="panel p-4">Belum ada email.</p>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-section">Bot Telegram</h2>
        {usesLocalBot ? (
          user ? (
            <>
              <BotInput />
              <p className="mt-2 text-note text-muted">
                Pukul 21.00 sampai 07.00 notifikasi ditahan. Untuk mencobanya sekarang, matikan Jam tenang di{" "}
                <Link href="/pengaturan#telegram" className="link">
                  Pengaturan
                </Link>
                .
              </p>
            </>
          ) : (
            <p className="text-note text-muted">Masuk dulu untuk mengirim perintah ke bot.</p>
          )
        ) : (
          <p className="text-note text-muted">TELEGRAM_BOT_TOKEN sudah diisi, jadi pesan dikirim ke Telegram sungguhan.</p>
        )}
        <ul className="mt-3 grid gap-3">
          {messages.map((m) => {
            const meta = (m.meta ?? {}) as Meta;
            return (
              <li key={m.id} className="panel max-w-md p-4">
                <BotText html={m.body} />
                <p className="tabular mt-1 text-tiny text-muted">{formatDateTime(m.createdAt)}</p>
                {meta.keyboard && usesLocalBot && user && <BotKeyboard rows={meta.keyboard} messageId={meta.messageId ?? 0} />}
              </li>
            );
          })}
        </ul>
        {!messages.length && <p className="panel mt-3 p-4">Belum ada pesan bot.</p>}
      </section>
    </div>
  );
}

export default function OutboxPage() {
  return (
    <main>
      <Page>
        <PageHeader
          title="Kotak keluar lokal"
          actions={
            <Link href="/dashboard" className="link">
              Buka beranda
            </Link>
          }
        >
          Email dan pesan bot yang seharusnya dikirim. Hanya ada di komputer ini, selama kunci layanan belum diisi.
        </PageHeader>
        <Suspense fallback={<p>Memuat</p>}>
          <Outbox />
        </Suspense>
      </Page>
    </main>
  );
}
