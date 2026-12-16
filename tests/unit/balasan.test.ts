import { describe, expect, it } from "vitest";
import { classifyLocally } from "@/lib/ai/classify";

const classify = (body: string) => classifyLocally("Re: Lamaran", body);

describe("klasifikasi balasan tanpa AI", () => {
  it("undangan wawancara beserta jadwalnya", () => {
    const result = classify("Kami mengundang Anda mengikuti wawancara daring pada 18 Desember 2026 pukul 10.00 WIB.");
    expect(result).toMatchObject({ label: "undangan", schedule: "18 Desember 2026 pukul 10.00 WIB" });
    expect(result.confidence).toBeGreaterThanOrEqual(0.75);
  });
  it("penolakan, tanpa mengarang alasan", () => {
    const result = classify("Mohon maaf, kami belum dapat melanjutkan proses Anda.");
    expect(result).toMatchObject({ label: "ditolak", reason: null });
  });
  it("penawaran kerja", () => expect(classify("Selamat, Anda diterima. Surat penawaran terlampir.").label).toBe("diterima"));
  it("balasan otomatis tidak mengubah status", () => expect(classify("Ini balasan otomatis. Lamaran telah kami terima.").label).toBe("lainnya"));
  it("isi yang bertentangan atau tidak jelas dianggap ragu", () => {
    expect(classify("Mohon maaf kandidat lain terpilih, tetapi kami mengundang Anda wawancara posisi lain.").confidence).toBeLessThan(0.75);
    expect(classify("Nanti kami kabari ya.").confidence).toBeLessThan(0.75);
  });
});
