"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Memuat ulang data selama ada proses yang berjalan, misalnya lamaran yang sedang dikirim. */
export function LiveRefresh({ active, every = 3000, max = 20 }: { active: boolean; every?: number; max?: number }) {
  const router = useRouter();
  const count = useRef(0);
  useEffect(() => {
    if (!active) {
      count.current = 0;
      return;
    }
    const timer = setInterval(() => {
      if (document.hidden) return;
      if (++count.current > max) return clearInterval(timer);
      router.refresh();
    }, every);
    return () => clearInterval(timer);
  }, [active, every, max, router]);
  return null;
}
