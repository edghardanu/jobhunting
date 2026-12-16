import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "LamarOtomatis: unggah CV sekali, pantau lamaran dari Telegram", template: "%s | LamarOtomatis" },
  description:
    "Unggah CV PDF dan isi preferensi. LamarOtomatis mencari lowongan yang cocok, melamar lewat email perusahaan, dan mengabari statusnya di Telegram.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F6FB" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1626" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body>
        {children}
        <Toaster
          position="top-center"
          toastOptions={{
            classNames: {
              toast: "!rounded-panel !border-border !bg-surface !font-sans !text-text !shadow-float",
              title: "!text-note !font-semibold",
            },
          }}
        />
      </body>
    </html>
  );
}
