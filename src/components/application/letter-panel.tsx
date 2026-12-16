"use client";
import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { useAction } from "@/hooks/use-action";
import { api, ApiError, messageOf } from "@/lib/api";

const BY = {
  ai: "Disusun AI dari profil Anda. Periksa dulu sebelum dikirim.",
  lokal: "Disusun dari templat dan profil Anda. Periksa dulu sebelum dikirim.",
  pengguna: "Sudah Anda sunting.",
};

type Props = {
  id: string;
  letter: string | null;
  by: keyof typeof BY | null;
  editable: boolean;
  /** Buat suratnya saat halaman dibuka supaya bisa ditinjau sebelum menyetujui. */
  autoCreate: boolean;
};

/** Surat lamaran yang bisa ditinjau, disalin, dan disunting sebelum terkirim. */
export function LetterPanel({ id, letter, by, editable, autoCreate }: Props) {
  const { run, busy } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const requested = useRef(false);

  const create = () => {
    setError(undefined);
    return run("buat", () => api(`/api/applications/${id}/letter`, "POST"), { onError: (e) => setError(messageOf(e)) });
  };
  useEffect(() => {
    if (letter || !autoCreate || requested.current) return;
    requested.current = true;
    void create();
    // Cukup sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setError(undefined);
    const ok = await run("simpan", () => api(`/api/applications/${id}/letter`, "PUT", { text: draft }), {
      success: "Surat tersimpan.",
      onError: (e) => setError(e instanceof ApiError ? (e.fields.text ?? e.message) : messageOf(e)),
    });
    if (ok) setDraft(null);
  };

  if (!letter) {
    if (error || (!autoCreate && !busy("buat"))) {
      return (
        <div className="grid justify-items-start gap-3">
          <p className="text-note text-muted">{error ?? "Surat dibuat saat lamaran disiapkan."}</p>
          <Button variant="secondary" onClick={create} busy={busy("buat")}>
            {error ? "Coba lagi" : "Lihat surat"}
          </Button>
        </div>
      );
    }
    return (
      <Loading className="grid gap-2.5">
        <p aria-hidden className="text-note text-muted">
          Menyusun surat untuk lowongan ini.
        </p>
        {["w-1/3", "w-full", "w-11/12", "w-4/5", "w-full", "w-2/3"].map((w) => (
          <Skeleton key={w} className={w} />
        ))}
      </Loading>
    );
  }

  if (draft !== null) {
    return (
      <div className="grid gap-3">
        <Field label="Surat lamaran" error={error} hint="Tulis hanya pengalaman dan keahlian yang benar-benar Anda miliki.">
          {(control) => <Textarea {...control} rows={16} value={draft} maxLength={6000} onChange={(e) => setDraft(e.target.value)} />}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} busy={busy("simpan")}>
            Simpan surat
          </Button>
          <Button variant="ghost" onClick={() => setDraft(null)}>
            Batal
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {by && editable && <p className="text-note text-muted">{BY[by]}</p>}
      <div className="max-w-[68ch] text-body break-words whitespace-pre-line">{letter}</div>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={letter} label="Salin surat" />
        {editable && (
          <Button variant="ghost" onClick={() => setDraft(letter)}>
            <Pencil aria-hidden />
            Sunting
          </Button>
        )}
      </div>
    </div>
  );
}
