"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "4rem 1.5rem", maxWidth: "36rem", margin: "0 auto", colorScheme: "light dark" }}>
        <title>Gangguan | LamarOtomatis</title>
        <h1>LamarOtomatis sedang terganggu</h1>
        <p>Data Anda aman. Coba muat ulang halaman ini.</p>
        <button onClick={() => retry()} style={{ padding: "0.75rem 1.25rem", font: "inherit", fontWeight: 600 }}>
          Muat ulang
        </button>
      </body>
    </html>
  );
}
