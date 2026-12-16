"use client";
import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import { CvDropzone } from "@/components/onboarding/cv-dropzone";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";

export type ResumeItem = { id: string; fileName: string; detail: string; isActive: boolean; reading: boolean; error: string | null };

/** F-16: beberapa versi CV, satu yang aktif. */
export function CvManager({ resumes }: { resumes: ResumeItem[] }) {
  const { run, busy, router } = useAction();
  const [adding, setAdding] = useState(false);
  const reading = resumes.find((r) => r.reading);

  return (
    <div className="grid gap-4">
      <ul className="-my-3 divide-y divide-border">
        {resumes.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-item break-words">{r.fileName}</p>
              <p className="text-note text-muted">{r.detail}</p>
              {r.error && <p className="text-note text-progress">{r.error}</p>}
            </div>
            <div className="flex items-center gap-1">
              {r.isActive ? (
                <span className="rounded-full bg-info-bg px-2.5 py-1 text-tiny text-info">Dipakai melamar</span>
              ) : (
                <Button
                  variant="secondary"
                  busy={busy(`pakai-${r.id}`)}
                  onClick={() => run(`pakai-${r.id}`, () => api(`/api/resumes/${r.id}`, "PATCH", { isActive: true }), { success: "CV ini dipakai untuk lamaran berikutnya." })}
                >
                  Pakai CV ini
                </Button>
              )}
              <Button asChild variant="ghost" size="icon">
                <a href={`/api/resumes/${r.id}/file`} target="_blank" rel="noopener" aria-label={`Buka ${r.fileName}`}>
                  <Download aria-hidden />
                </a>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Hapus ${r.fileName}`}
                busy={busy(`hapus-${r.id}`)}
                onClick={() =>
                  run(`hapus-${r.id}`, () => api<{ result: string }>(`/api/resumes/${r.id}`, "DELETE"), {
                    success: ({ result }) =>
                      result === "diarsipkan" ? "CV dihapus dari daftar. Salinannya tetap ada di lamaran yang sudah terkirim." : "CV dihapus.",
                  })
                }
              >
                {!busy(`hapus-${r.id}`) && <Trash2 aria-hidden />}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {adding || reading || !resumes.length ? (
        <CvDropzone
          readingId={reading?.id}
          onRead={() => {
            setAdding(false);
            router.refresh();
          }}
        />
      ) : (
        <Button variant="secondary" className="justify-self-start" onClick={() => setAdding(true)}>
          Unggah versi baru
        </Button>
      )}
      <p className="text-note text-muted">CV baru tidak mengubah profil yang sudah Anda periksa. Sunting profil di atas bila datanya berubah.</p>
    </div>
  );
}
