"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { messageOf } from "@/lib/api";

type Options<T> = { success?: string | ((result: T) => string); refresh?: boolean; onError?: (error: unknown) => void };

/** Menjalankan satu aksi: tombol sibuk, pesan hasil, lalu data halaman dimuat ulang. */
export function useAction() {
  const router = useRouter();
  const [running, setRunning] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();

  async function run<T>(key: string, task: () => Promise<T>, options: Options<T> = {}): Promise<T | undefined> {
    setRunning(key);
    setLast(key);
    try {
      const result = await task();
      if (options.success) toast.success(typeof options.success === "string" ? options.success : options.success(result));
      if (options.refresh !== false) startRefresh(() => router.refresh());
      return result;
    } catch (error) {
      if (options.onError) options.onError(error);
      else toast.error(messageOf(error));
      return undefined;
    } finally {
      setRunning(null);
    }
  }

  const busy = (key?: string) =>
    key ? running === key || (refreshing && last === key) : running !== null || refreshing;

  return { run, busy, router };
}
