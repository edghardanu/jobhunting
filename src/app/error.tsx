"use client";
import { useEffect } from "react";
import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <MessagePage title="Halaman ini gagal dimuat" action={<Button onClick={() => retry()}>Muat ulang</Button>}>
      Data Anda aman. Coba muat ulang, atau kembali beberapa menit lagi.
    </MessagePage>
  );
}
