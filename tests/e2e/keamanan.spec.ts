import { expect, request, test } from "@playwright/test";
import { giveConsent, signIn, USER_STATE } from "./helpers";

const ORIGIN = "http://localhost:3100";

test("halaman aplikasi mengarahkan pengunjung ke halaman masuk", async ({ page }) => {
  for (const path of ["/dashboard", "/lowongan", "/lamaran", "/pengaturan", "/admin", "/onboarding"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/masuk$/);
  }
});

test("endpoint menolak permintaan tanpa sesi atau tanpa kunci", async ({ request }) => {
  for (const path of ["/api/matches", "/api/applications", "/api/resumes", "/api/profile", "/api/preferences", "/api/account/export", "/api/telegram"]) {
    expect((await request.get(path)).status(), path).toBe(401);
  }
  expect((await request.post("/api/cron/tick")).status()).toBe(401);
  expect((await request.post("/api/telegram/webhook", { data: { update_id: 1 } })).status()).toBe(401);
  expect((await request.post("/api/email/inbound", { data: {} })).status()).toBe(503);
  expect((await request.get("/api/storage/local?op=get&key=x")).status()).toBe(403);
  expect((await request.post("/api/cron/tick", { headers: { Authorization: "Bearer kunci-cron-uji-e2e" } })).status()).toBe(200);
});

test("pengguna lain tidak bisa membuka CV dan lamaran orang lain", async ({ page }) => {
  const owner = await request.newContext({ baseURL: ORIGIN, storageState: USER_STATE });
  const { resumes } = await (await owner.get("/api/resumes")).json();
  const { applications } = await (await owner.get("/api/applications")).json();
  expect(resumes.length).toBeGreaterThan(0);
  expect(applications.length).toBeGreaterThan(0);

  await page.goto("/masuk");
  await signIn(page, "orang-lain@uji.example");
  const before = await page.request.get("/api/matches");
  expect(before.status()).toBe(403);
  await giveConsent(page);
  for (const path of [`/api/resumes/${resumes[0].id}`, `/api/resumes/${resumes[0].id}/file`, `/api/applications/${applications[0].id}`]) {
    expect((await page.request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
  expect((await page.request.patch(`/api/applications/${applications[0].id}`, { data: { action: "setujui" } })).status()).toBe(404);
  expect((await page.request.delete(`/api/resumes/${resumes[0].id}`)).status()).toBe(404);
  expect((await page.request.post("/api/admin/sources", { data: {} })).status()).toBe(403);
});

test("permintaan dari situs lain ditolak", async () => {
  const owner = await request.newContext({ baseURL: ORIGIN, storageState: USER_STATE });
  const response = await owner.patch("/api/preferences", { data: { paused: true }, headers: { Origin: "https://jahat.example" } });
  expect(response.status()).toBe(403);
});

test("header keamanan terpasang", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("menghapus akun menghapus semua datanya", async ({ page }) => {
  await page.goto("/masuk");
  await signIn(page, "hapus@uji.example");
  await giveConsent(page);
  expect((await page.request.delete("/api/account", { data: { confirm: "hapus saja" } })).status()).toBe(422);
  expect((await page.request.delete("/api/account", { data: { confirm: "HAPUS" } })).status()).toBe(200);
  expect((await page.request.get("/api/profile")).status()).toBe(401);
});
