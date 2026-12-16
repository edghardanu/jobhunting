"use client";
import { useEffect, useRef, useState } from "react";

export type SaveState = "diam" | "menyimpan" | "tersimpan" | "gagal";

/** Menyimpan draf beberapa saat setelah pengguna berhenti mengetik. */
export function useAutosave<T>(value: T, enabled: boolean, save: (value: T) => Promise<unknown>, delay = 900): SaveState {
  const [state, setState] = useState<SaveState>("diam");
  const saveRef = useRef(save);
  const serialized = JSON.stringify(value);
  const lastSaved = useRef(serialized);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    if (!enabled || serialized === lastSaved.current) return;
    const timer = setTimeout(async () => {
      setState("menyimpan");
      try {
        await saveRef.current(JSON.parse(serialized) as T);
        lastSaved.current = serialized;
        setState("tersimpan");
      } catch {
        setState("gagal");
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [serialized, enabled, delay]);
  return state;
}

export const SAVE_TEXT: Record<SaveState, string> = {
  diam: "",
  menyimpan: "Menyimpan",
  tersimpan: "Tersimpan otomatis",
  gagal: "Belum tersimpan. Periksa koneksi Anda.",
};
