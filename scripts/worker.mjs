// Detak terjadwal untuk komputer lokal atau server sendiri: memanggil /api/cron/tick tiap 30 detik.
const url = new URL("/api/cron/tick", process.env.APP_URL ?? "http://localhost:3000");
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET belum diisi. Jalankan: npm run setup");
  process.exit(1);
}

async function tick() {
  try {
    const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(90_000) });
    const body = await response.json();
    if (!response.ok) console.error(`Detak ditolak (${response.status}): ${body?.error?.message ?? ""}`);
    else if (body.processed) console.log(`${new Date().toLocaleTimeString("id-ID")}  ${body.processed} tugas selesai`);
  } catch (error) {
    console.error(`Server belum bisa dihubungi di ${url.origin}: ${error.cause?.code ?? error.message}`);
  }
  setTimeout(tick, 30_000);
}

console.log(`Worker memanggil ${url} tiap 30 detik. Tekan Ctrl+C untuk berhenti.`);
tick();
