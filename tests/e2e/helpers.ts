import { expect, type Page } from "@playwright/test";

/** Sesi pengguna yang sudah selesai onboarding, dibuat alur.spec dan dipakai uji lain. */
export const USER_STATE = "test-results/pengguna.json";

/** Masuk lewat tautan email di kotak keluar lokal. */
export async function signIn(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Kirim tautan masuk" }).click();
  await page.getByRole("link", { name: "kotak keluar lokal" }).click();
  await page.locator("li", { hasText: email }).locator("a[href*='magic-link/verify']").first().click();
  await page.waitForURL("**/persetujuan");
}

export async function giveConsent(page: Page) {
  await page.getByText("Saya setuju data saya diproses").click();
  await page.getByRole("button", { name: "Setuju dan lanjutkan" }).click();
  await page.waitForURL("**/onboarding**");
}

export const toast = (page: Page, text: string | RegExp) => expect(page.locator("[data-sonner-toast]").filter({ hasText: text }).first()).toBeVisible();
