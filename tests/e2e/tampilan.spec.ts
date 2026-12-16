import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { USER_STATE } from "./helpers";

const PUBLIC = ["/", "/masuk", "/privasi", "/ketentuan"];
const APP = ["/dashboard", "/lowongan", "/lamaran", "/pengaturan", "/lowongan/tambah"];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`aksesibilitas, tema ${colorScheme}`, () => {
    test.use({ colorScheme, storageState: USER_STATE });
    for (const path of [...PUBLIC, ...APP]) {
      test(path, async ({ page, context }) => {
        if (PUBLIC.includes(path)) await context.clearCookies();
        await page.goto(path, { waitUntil: "networkidle" });
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      });
    }
  });
}

test.describe("ponsel", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, storageState: USER_STATE });

  for (const path of [...PUBLIC, ...APP]) {
    test(`${path} tidak meluber dan target sentuhnya cukup besar`, async ({ page, context }) => {
      if (PUBLIC.includes(path)) await context.clearCookies();
      await page.goto(path, { waitUntil: "networkidle" });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      // Tautan di dalam kalimat dikecualikan WCAG, jadi yang diperiksa tombol dan navigasi.
      // Area sentuh bisa lebih besar dari yang terlihat: lewat ::before, label, atau kotak isian di sekelilingnya.
      const small = await page.evaluate(() => {
        const touchHeight = (el: HTMLElement) => {
          const before = getComputedStyle(el, "::before");
          const extended = before.content !== "none" && before.position === "absolute" ? parseFloat(before.height) || 0 : 0;
          const box = el.closest("label, [data-touch-area]")?.getBoundingClientRect().height ?? 0;
          return Math.round(Math.max(el.getBoundingClientRect().height, extended, el.matches("input, [role=switch]") ? box : 0));
        };
        return [...document.querySelectorAll<HTMLElement>("button, nav a, input:not([type=checkbox]):not([type=radio]):not([type=file]), select, summary")]
          .filter((el) => el.offsetParent !== null && !el.closest(".sr-only, [aria-hidden=true]") && !el.classList.contains("sr-only"))
          .map((el) => ({ name: (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 40), h: touchHeight(el) }))
          .filter((b) => b.h > 1 && b.h < 44);
      });
      expect(small).toEqual([]);
    });
  }

  test("filter terbuka di bottom sheet, detail mengisi layar dengan tombol menempel di bawah", async ({ page }) => {
    await page.goto("/lowongan");
    await page.getByRole("button", { name: /^Filter/ }).click();
    await expect(page.getByRole("dialog", { name: "Filter lowongan" })).toBeVisible();
    await page.getByRole("button", { name: /^Tampilkan/ }).click();
    await page.getByRole("listitem").getByRole("link").first().click();
    await page.waitForURL(/\/lowongan\/\w+$/);
    await expect(page.getByRole("navigation", { name: "Utama" })).toBeHidden();
  });
});

test.describe("papan ketik", () => {
  test.use({ storageState: USER_STATE });
  test("fokus terlihat dengan garis 2 px", async ({ page }) => {
    await page.goto("/lowongan", { waitUntil: "networkidle" });
    for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
    const outline = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!);
      return { width: style.outlineWidth, style: style.outlineStyle };
    });
    expect(outline).toEqual({ width: "2px", style: "solid" });
  });
});
