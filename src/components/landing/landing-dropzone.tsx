"use client";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { CvDropzone } from "@/components/onboarding/cv-dropzone";
import { savePendingCv } from "@/lib/cv/client-file";

/** Berkas disimpan di peramban, lalu diunggah setelah pengguna masuk dan menyetujui pemrosesan data. */
export function LandingDropzone() {
  const router = useRouter();
  const pick = useCallback(
    async (file: File) => {
      // Mode privat tertentu menolak penyimpanan: pengguna memilih berkasnya lagi setelah masuk.
      const saved = await savePendingCv(file).then(
        () => true,
        () => false,
      );
      router.push(saved ? "/masuk?cv=1" : "/masuk");
    },
    [router],
  );
  return <CvDropzone onPick={pick} />;
}
