import Link from "next/link";
import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main>
      <MessagePage
        title="Halaman tidak ditemukan"
        action={
          <Button asChild>
            <Link href="/dashboard">Buka beranda</Link>
          </Button>
        }
      >
        Tautannya mungkin salah, atau lowongan dan lamarannya sudah dihapus.
      </MessagePage>
    </main>
  );
}
