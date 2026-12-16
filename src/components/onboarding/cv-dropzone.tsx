"use client";
import { CircleCheck, FileUp, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { api, ApiError, messageOf } from "@/lib/api";
import { checkCvFile, takePendingCv } from "@/lib/cv/client-file";
import { formatBytes } from "@/lib/format";
import type { UploadTarget } from "@/lib/storage";
import { cn } from "@/lib/utils";

type Phase =
  | { name: "kosong" }
  | { name: "unggah"; file: string; size: number; progress: number }
  | { name: "baca"; resumeId: string }
  | { name: "selesai" };

type ResumeState = { parseStatus: "menunggu_unggah" | "membaca" | "selesai" | "gagal" };

type Props = {
  /** Mode halaman utama: berkas hanya dipilih, belum diunggah. */
  onPick?: (file: File) => Promise<void>;
  /** Dipanggil setelah isi CV selesai dibaca, berhasil atau tidak. */
  onRead?: (resumeId: string) => void;
  /** CV yang sedang dibaca saat halaman dimuat ulang. */
  readingId?: string;
  /** Lanjutkan berkas yang dipilih di halaman utama sebelum login. */
  resumePending?: boolean;
  className?: string;
};

function put(url: string, headers: Record<string, string>, body: Blob, signal: AbortSignal, onProgress: (sent: number) => void) {
  // fetch belum melaporkan kemajuan unggah, jadi memakai XHR.
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [key, value] of Object.entries(headers)) xhr.setRequestHeader(key, value);
    xhr.upload.onprogress = (e) => onProgress(Math.min(e.loaded, body.size));
    const failed = () => reject(new ApiError(xhr.status, "unggah_gagal", "Unggahan terputus. Periksa koneksi lalu coba lagi."));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : failed());
    xhr.onerror = failed;
    xhr.onabort = () => reject(new DOMException("dibatalkan", "AbortError"));
    signal.addEventListener("abort", () => xhr.abort());
    xhr.send(body);
  });
}

/** Mengirim berkas utuh, atau per potongan bila tempat penyimpanannya meminta begitu. */
async function upload({ url, headers, partBytes = Infinity }: UploadTarget, file: File, signal: AbortSignal, onProgress: (percent: number) => void) {
  for (let part = 0, start = 0; start < file.size; part++, start += partBytes) {
    const body = file.slice(start, Math.min(start + partBytes, file.size));
    const target = partBytes === Infinity ? url : `${url}&part=${part}`;
    await put(target, headers, body, signal, (sent) => onProgress(Math.round(((start + sent) / file.size) * 100)));
  }
}

/** Area unggah CV dengan tujuh keadaan dari DESIGN 4.4. */
export function CvDropzone({ onPick, onRead, readingId, resumePending = false, className }: Props) {
  const [phase, setPhase] = useState<Phase>(readingId ? { name: "baca", resumeId: readingId } : { name: "kosong" });
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController>(null);
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  });

  const start = useCallback(
    async (file: File) => {
      setError(undefined);
      const problem = await checkCvFile(file);
      if (problem) return setError(problem);
      if (onPick) {
        try {
          await onPick(file);
        } catch (e) {
          setError(messageOf(e));
        }
        return;
      }
      const controller = new AbortController();
      abort.current = controller;
      setPhase({ name: "unggah", file: file.name, size: file.size, progress: 0 });
      try {
        const { resumeId, upload: target } = await api<{ resumeId: string; upload: UploadTarget }>(
          "/api/resumes/upload-url",
          "POST",
          { fileName: file.name, sizeBytes: file.size, mimeType: "application/pdf" },
          controller.signal,
        );
        await upload(target, file, controller.signal, (progress) =>
          setPhase((p) => (p.name === "unggah" ? { ...p, progress } : p)),
        );
        await api("/api/resumes/complete", "POST", { resumeId }, controller.signal);
        setPhase({ name: "baca", resumeId });
      } catch (e) {
        setPhase({ name: "kosong" });
        if (!controller.signal.aborted) setError(messageOf(e));
      }
    },
    [onPick],
  );

  useEffect(() => {
    if (!resumePending) return;
    void takePendingCv().then((file) => file && start(file));
  }, [resumePending, start]);

  const readingNow = phase.name === "baca" ? phase.resumeId : null;
  useEffect(() => {
    if (!readingNow) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const { parseStatus } = await api<ResumeState>(`/api/resumes/${readingNow}`);
        if (stopped) return;
        if (parseStatus === "selesai" || parseStatus === "gagal") {
          setPhase({ name: "selesai" });
          onReadRef.current?.(readingNow);
          return;
        }
      } catch {
        // Gangguan sesaat: coba lagi pada putaran berikutnya.
      }
      if (!stopped) timer = setTimeout(poll, 1500);
    };
    timer = setTimeout(poll, 800);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [readingNow]);

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && phase.name !== "unggah" && phase.name !== "baca") void start(file);
  };

  const announcement =
    phase.name === "unggah"
      ? `Mengunggah, ${Math.floor(phase.progress / 25) * 25} persen`
      : phase.name === "baca"
        ? "Membaca CV Anda. Biasanya kurang dari 1 menit."
        : phase.name === "selesai"
          ? "CV terbaca. Periksa datanya."
          : "";

  return (
    <div className={cn("grid gap-2", className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragging(false)}
        onDrop={drop}
        className={cn(
          "grid min-h-48 content-center justify-items-center gap-4 rounded-panel border-2 border-dashed border-line-strong bg-surface px-5 py-8 text-center transition-colors duration-150",
          dragging && "border-primary bg-info-bg",
          error && "border-danger",
          (phase.name === "baca" || phase.name === "selesai") && "border-solid border-border",
        )}
      >
        {phase.name === "kosong" && (
          <>
            <FileUp aria-hidden className="size-8 text-primary" />
            <p className="max-w-[30ch]">
              Taruh CV di sini atau pilih berkas. <span className="block text-muted">PDF, maksimal 10 MB.</span>
            </p>
            <Button size="lg" onClick={() => input.current?.click()}>
              Pilih berkas
            </Button>
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              tabIndex={-1}
              aria-label="Berkas CV dalam PDF"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void start(file);
              }}
            />
          </>
        )}
        {phase.name === "unggah" && (
          <div className="grid w-full max-w-sm gap-3">
            <p className="truncate text-item">{phase.file}</p>
            <div
              role="progressbar"
              aria-label="Kemajuan unggah"
              aria-valuenow={phase.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 overflow-hidden rounded-full bg-border"
            >
              <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${phase.progress}%` }} />
            </div>
            <p className="tabular text-note text-muted">
              {phase.progress}% dari {formatBytes(phase.size)}
            </p>
            <Button variant="secondary" className="justify-self-center" onClick={() => abort.current?.abort()}>
              Batalkan
            </Button>
          </div>
        )}
        {phase.name === "baca" && (
          <>
            <LoaderCircle aria-hidden className="size-8 animate-spin text-primary" />
            <p>Membaca CV Anda. Biasanya kurang dari 1 menit.</p>
          </>
        )}
        {phase.name === "selesai" && (
          <>
            <CircleCheck aria-hidden className="size-8 text-success" />
            <p>CV terbaca. Periksa datanya.</p>
          </>
        )}
      </div>
      {error && <FieldError>{error}</FieldError>}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
