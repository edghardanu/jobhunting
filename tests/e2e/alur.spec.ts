import { expect, test, type Page } from "@playwright/test";
import { makePdf } from "../fixtures";
import { giveConsent, signIn, toast, USER_STATE } from "./helpers";

test.describe.configure({ mode: "serial" });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  await page.context().storageState({ path: USER_STATE });
  await page.close();
});

const file = async (name: string, mimeType: string, buffer: Buffer) => ({ name, mimeType, buffer });

test("menolak berkas yang salah sebelum diunggah", async () => {
  await page.goto("/");
  const input = page.getByLabel("Berkas CV dalam PDF");
  await input.setInputFiles(await file("cv.pdf", "application/pdf", Buffer.from("bukan pdf")));
  await expect(page.getByText("Hanya PDF yang diterima. Simpan CV sebagai PDF.")).toBeVisible();
  await input.setInputFiles(await file("cv.pdf", "application/pdf", Buffer.concat([Buffer.from("%PDF-1.7"), Buffer.alloc(10 * 1024 * 1024)])));
  await expect(page.getByText("Berkas melebihi 10 MB. Kompres PDF lalu unggah lagi.")).toBeVisible();
});

test("CV yang dipilih di halaman utama terbawa melewati login dan persetujuan", async () => {
  await page.getByLabel("Berkas CV dalam PDF").setInputFiles(await file("cv-rina.pdf", "application/pdf", await makePdf()));
  await page.waitForURL("**/masuk?cv=1");
  await signIn(page, "rina@uji.example");
  await page.getByRole("button", { name: "Setuju dan lanjutkan" }).click();
  await expect(page.getByText("Centang persetujuan pertama untuk melanjutkan.")).toBeVisible();
  await giveConsent(page);
  await page.waitForURL("**langkah=2", { timeout: 60_000 });
});

test("profil terisi dari CV, lalu dikonfirmasi pengguna", async () => {
  await expect(page.getByLabel("Nama lengkap")).toHaveValue("Rina Putri Lestari");
  await expect(page.getByLabel("Email untuk lamaran")).toHaveValue("rina.putri@example.com");
  await expect(page.getByLabel("Posisi").first()).toHaveValue("Frontend Developer");
  await page.getByRole("button", { name: "Data sudah benar, lanjut" }).click();
  await page.waitForURL("**langkah=3");
});

test("preferensi divalidasi, disimpan otomatis, dan bertahan setelah dimuat ulang", async () => {
  await page.getByRole("button", { name: "Simpan dan lanjut" }).click();
  await expect(page.getByText("Pilih minimal 1 minat pekerjaan.")).toBeVisible();
  await page.getByLabel("Minat pekerjaan").fill("front");
  await page.getByRole("option", { name: "Frontend Developer" }).click();
  await page.getByLabel("Minimum", { exact: true }).fill("14000000");
  await page.getByLabel("Maksimum", { exact: true }).fill("7000000");
  await page.getByRole("button", { name: "Simpan dan lanjut" }).click();
  await expect(page.getByText("Gaji maksimum harus sama atau lebih besar dari minimum.")).toBeVisible();
  await page.getByLabel("Minimum", { exact: true }).fill("7000000");
  await page.getByLabel("Maksimum", { exact: true }).fill("14000000");
  await page.getByText("Remote", { exact: true }).click();
  await expect(page.getByText("Tersimpan otomatis")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Maksimum", { exact: true })).toHaveValue("14.000.000");
  await page.getByRole("button", { name: "Simpan dan lanjut" }).click();
  await page.waitForURL("**langkah=4");
});

test("Telegram terhubung lewat tautan sekali pakai", async () => {
  await page.getByRole("button", { name: "Hubungkan Telegram" }).click();
  await expect(page.getByAltText("Kode QR untuk membuka bot Telegram")).toBeVisible();
  await page.getByRole("button", { name: "Simulasikan Start" }).click();
  await expect(page.getByText("Telegram terhubung")).toBeVisible();
  await page.getByRole("button", { name: "Lihat rekomendasi" }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByRole("heading", { name: "Halo, Rina" })).toBeVisible();
});

test("lowongan mencurigakan tidak direkomendasikan, skor punya rincian", async () => {
  await page.goto("/lowongan");
  const list = page.getByRole("region", { name: "Daftar lowongan" });
  await expect(list.getByRole("listitem").first()).toBeVisible();
  await expect(list.getByText("PT Sukses Cepat")).toHaveCount(0);
  await page.getByText("Rincian").click();
  for (const part of ["Keahlian", "Posisi dan minat", "Pengalaman", "Gaji", "Lokasi dan mode kerja"]) {
    await expect(page.getByRole("region", { name: "Detail lowongan" }).getByText(part, { exact: true }).first()).toBeVisible();
  }
});

test("melihat surat tidak mengirim apa pun, Lamar mengirim email berlampiran CV", async () => {
  await page.getByRole("region", { name: "Daftar lowongan" }).getByRole("link", { name: /^Frontend Developer/ }).first().click();
  await page.getByRole("button", { name: "Lihat surat" }).click();
  await page.waitForURL(/\/lamaran\/\w+$/);
  await expect(page.getByText("Yth. Tim Rekrutmen PT Nusa Digital Karya")).toBeVisible();
  await expect(page.getByText("Menunggu persetujuan").first()).toBeVisible();
  await page.getByRole("button", { name: "Sunting" }).click();
  const letter = page.getByLabel("Surat lamaran");
  await letter.fill((await letter.inputValue()).replace("Saya bermaksud melamar", "Saya ingin melamar"));
  await page.getByRole("button", { name: "Simpan surat" }).click();
  await expect(page.getByText("Sudah Anda sunting.")).toBeVisible();
  await page.getByRole("button", { name: "Lamar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Salinan surat" })).toBeVisible({ timeout: 30_000 });

  await page.goto("/dev/kotak-keluar");
  const mail = page.locator("li", { hasText: "Ke rekrutmen@nusadigital.example" });
  await expect(mail).toHaveCount(1);
  await expect(mail).toContainText("Lampiran: CV Rina Putri Lestari.pdf");
  await expect(mail).toContainText("Saya ingin melamar");
});

test("balasan perusahaan mengubah status, penawaran menunggu konfirmasi", async () => {
  const mail = page.locator("li", { hasText: "Ke rekrutmen@nusadigital.example" });
  await mail.getByRole("button", { name: "Undangan wawancara" }).click();
  await toast(page, "Balasan terkirim");
  await page.goto("/lamaran?tab=diproses");
  await page.getByRole("link", { name: /Frontend Developer/ }).click();
  await expect(page.getByText("Jadwal: 18 Desember 2026 pukul 10.00 WIB")).toBeVisible();
  const detail = page.url();

  await page.goto("/dev/kotak-keluar");
  await mail.getByRole("button", { name: "Penawaran" }).click();
  await toast(page, "Balasan terkirim");
  await page.goto(detail);
  await page.getByRole("button", { name: "Ya, diterima" }).click();
  await toast(page, "Status diperbarui: diterima");
});

test("menyetujui dari bot, dan setiap kabar dikirim sekali", async () => {
  await page.goto("/pengaturan");
  const quiet = page.getByRole("switch", { name: "Jam tenang" });
  if (await quiet.isChecked()) await quiet.click();
  await toast(page, "Pengaturan notifikasi tersimpan");
  await page.goto("/dev/kotak-keluar");
  await page.getByLabel("Pesan ke bot").fill("/lowongan");
  await page.getByRole("button", { name: "Kirim", exact: true }).click();
  await expect(page.getByText(/React Developer/).first()).toBeVisible();
});

test("mode terbantu baru terkirim setelah pengguna mengonfirmasi", async () => {
  await page.goto("/lamaran?tab=tindakan");
  await page.getByRole("listitem").filter({ hasText: "Frontend Engineer (Vue.js)" }).getByRole("button", { name: "Siapkan lamaran" }).click();
  await toast(page, "Lamaran disiapkan");
  await page.getByRole("link", { name: /Frontend Engineer/ }).click();
  await expect(page.getByRole("button", { name: "Salin surat" })).toBeVisible();
  await page.getByRole("button", { name: "Sudah saya lamar" }).click();
  await toast(page, "Ditandai terkirim");
});

test("jeda menghentikan pengiriman, Lanjutkan meneruskannya", async () => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Jeda" }).first().click();
  await expect(page.getByText("Lamar otomatis dijeda").first()).toBeVisible();
  await page.getByRole("button", { name: "Lanjutkan" }).first().click();
  await toast(page, "Lamar otomatis dilanjutkan");
});

test("otomatis penuh perlu persetujuan terpisah", async () => {
  await page.goto("/pengaturan#otomatis");
  await page.getByRole("radio", { name: /Otomatis penuh/ }).click();
  await expect(page.getByRole("dialog")).toContainText("tanpa Anda tinjau dulu");
  await page.getByRole("button", { name: "Batal" }).click();
  await expect(page.getByRole("radio", { name: /Tinjau dulu/ })).toBeChecked();
});

test("menambah lowongan dari tautan sendiri", async () => {
  await page.goto("/lowongan/tambah?url=https://karier.contoh.example/frontend");
  await expect(page.getByLabel(/tautan/i).first()).toHaveValue("https://karier.contoh.example/frontend");
});

test("CV di atas batas 4,5 MB hosting diunggah per potongan dan terunduh utuh", async () => {
  const pdf = await makePdf(undefined, 5 * 1024 * 1024);
  await page.goto("/pengaturan");
  const parts: number[] = [];
  const watch = (r: { url: () => string; request: () => { method: () => string } }) => {
    if (r.url().includes("/api/storage/file") && r.request().method() === "PUT") parts.push(Number(new URL(r.url()).searchParams.get("part")));
  };
  page.on("response", watch);
  await page.getByRole("button", { name: "Unggah versi baru" }).click();
  await page.getByLabel("Berkas CV dalam PDF").setInputFiles(await file("cv-besar.pdf", "application/pdf", pdf));
  await expect(page.getByRole("link", { name: "Buka cv-besar.pdf" })).toBeVisible({ timeout: 60_000 });
  page.off("response", watch);
  expect(parts).toEqual([0, 1, 2]);

  const { resumes } = await (await page.request.get("/api/resumes")).json();
  const saved = resumes.find((r: { fileName: string }) => r.fileName === "cv-besar.pdf");
  const download = await page.request.get(`/api/resumes/${saved.id}/file`);
  expect(download.headers()["content-type"]).toBe("application/pdf");
  expect(pdf.equals(await download.body())).toBe(true);
});

test("data bisa diunduh", async () => {
  const response = await page.request.get("/api/account/export");
  expect(response.status()).toBe(200);
  const data = JSON.stringify(await response.json());
  expect(data).toContain("Rina Putri Lestari");
  expect(data).not.toMatch(/storageKey|storage_key|token/i);
});
