import { describe, expect, it } from "vitest";
import { trackSteps } from "@/lib/applications/track";
import { APPLICATION_STATUSES, canTransition, type ApplicationStatus } from "@/lib/constants/status";

describe("diagram status PRD 5.6", () => {
  it("status akhir tidak bisa berubah lagi", () => {
    for (const from of ["diterima", "ditolak", "dibatalkan"] as const) {
      expect(APPLICATION_STATUSES.filter((to) => canTransition(from, to))).toEqual([]);
    }
  });
  it("tidak ada jalan ke terkirim tanpa melewati persetujuan", () => {
    expect(canTransition("menunggu_persetujuan", "terkirim")).toBe(false);
    expect(APPLICATION_STATUSES.filter((from) => canTransition(from, "terkirim"))).toEqual(["antre"]);
  });
});

describe("Jalur Lamaran", () => {
  const states = (status: ApplicationStatus, extra = {}) =>
    trackSteps({ status, mode: "email", approvedAt: new Date(), sentAt: null, processed: false, ...extra }).map((s) => s.state);

  it.each([
    ["menunggu_persetujuan", ["berjalan", "belum", "belum", "belum"]],
    ["antre", ["selesai", "berjalan", "belum", "belum"]],
    ["terkirim", ["selesai", "selesai", "belum", "belum"]],
    ["diproses", ["selesai", "selesai", "berjalan", "belum"]],
    ["gagal", ["selesai", "gagal", "belum", "belum"]],
  ] as const)("%s", (status, expected) => expect(states(status)).toEqual(expected));

  it("titik akhir menjadi diterima atau ditolak, dan jujur bila tidak pernah diproses", () => {
    expect(states("diterima", { processed: true })).toEqual(["selesai", "selesai", "selesai", "diterima"]);
    expect(states("ditolak")).toEqual(["selesai", "selesai", "dilewati", "ditolak"]);
  });
  it("mode terbantu: titik Terkirim kosong sampai pengguna mengonfirmasi", () => {
    expect(states("antre", { mode: "terbantu" })).toEqual(["selesai", "belum", "belum", "belum"]);
  });
});
