import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const blocks = [...css.matchAll(/:root\s*\{([^}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((v) => [v[1], v[2]])));
const themes = { terang: blocks[0], gelap: blocks[1] };

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = [
  ["text", "bg"], ["text", "surface"], ["text", "hover"], ["text", "info-bg"], ["text", "neutral-bg"],
  ["muted", "bg"], ["muted", "surface"], ["muted", "hover"], ["muted", "info-bg"], ["muted", "neutral-bg"],
  ["primary", "bg"], ["primary", "surface"], ["primary", "info-bg"], ["on-primary", "primary"], ["on-primary", "primary-hover"], ["on-danger", "danger-solid"],
  ["info", "info-bg"], ["neutral", "neutral-bg"], ["progress", "progress-bg"], ["success", "success-bg"], ["danger", "danger-bg"],
  ["danger", "surface"], ["danger", "bg"], ["success", "surface"], ["progress", "surface"],
];

// DESIGN 8: verifikasi token saat implementasi.
describe.each(Object.entries(themes))("kontras WCAG AA, tema %s", (_name, theme) => {
  it.each(TEXT)("teks %s di atas %s minimal 4,5:1", (fg, bg) => expect(ratio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5));
  it.each([["line-strong", "surface"], ["line-strong", "bg"], ["primary", "surface"]])("batas kontrol %s di atas %s minimal 3:1", (fg, bg) => {
    expect(ratio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(3);
  });
});
