import { connection } from "next/server";
import { Suspense } from "react";
import { env } from "@/lib/env";

/** Dibaca saat permintaan datang, jadi CONTACT_EMAIL bisa diganti tanpa build ulang. */
async function Contact({ lead }: { lead: string }) {
  await connection();
  if (!env.CONTACT_EMAIL) return null;
  return (
    <>
      <h2>Kontak</h2>
      <p>
        {lead}{" "}
        <a className="link" href={`mailto:${env.CONTACT_EMAIL}`}>
          {env.CONTACT_EMAIL}
        </a>
      </p>
    </>
  );
}

export const ContactSection = ({ lead }: { lead: string }) => (
  <Suspense fallback={null}>
    <Contact lead={lead} />
  </Suspense>
);
