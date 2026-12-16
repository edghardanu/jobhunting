import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { findUnsupportedClaims, localLetter, type LetterProfile } from "@/lib/applications/letter";
import { MAX_CV_BYTES } from "@/lib/constants/options";
import { PdfError, readPdf } from "@/lib/cv/pdf";
import { makePdf } from "../fixtures";

const problemOf = (bytes: Buffer) =>
  readPdf(bytes).then(
    () => null,
    (e: PdfError) => e.problem,
  );

describe("F-11, pemeriksaan berkas", () => {
  it("membaca teks PDF", async () => expect((await readPdf(await makePdf())).text).toContain("RINA PUTRI LESTARI"));
  it("menolak berkas yang hanya berganti nama", async () => expect(await problemOf(Buffer.from("PK\x03\x04 ini docx"))).toBe("bukan_pdf"));
  it("menolak berkas di atas 10 MB", async () => expect(await problemOf(Buffer.alloc(MAX_CV_BYTES + 1))).toBe("terlalu_besar"));
  it("menolak PDF rusak", async () => expect(await problemOf(Buffer.from("%PDF-1.7\nrusak"))).toBe("rusak"));
  it("menolak PDF yang menjalankan skrip atau membawa lampiran", async () => {
    const script = await PDFDocument.create();
    script.addPage();
    script.addJavaScript("x", "app.alert('x')");
    expect(await problemOf(Buffer.from(await script.save({ useObjectStreams: false })))).toBe("berbahaya");
    const attached = await PDFDocument.create();
    attached.addPage();
    await attached.attach(Buffer.from("MZ"), "program.exe");
    expect(await problemOf(Buffer.from(await attached.save()))).toBe("berbahaya");
  });
});

describe("F-31, surat hanya berisi fakta profil", () => {
  const profile: LetterProfile = {
    fullName: "Rina Putri",
    email: "rina@uji.example",
    phone: "081234567890",
    summary: "",
    skills: ["React", "TypeScript"],
    experiences: [{ title: "Frontend Developer", company: "PT Contoh", start: "2024-01", end: "sekarang", description: "" }],
    educations: [{ institution: "Universitas Contoh", major: "Teknik Informatika", level: "s1", year: "2023" }],
    experienceYears: 2.5,
    educationLevel: "s1",
  };
  const job = { title: "Frontend Developer", company: "PT Tujuan", description: "", skills: ["React", "GraphQL"], language: "id" as const };

  it("menemukan keahlian, gelar, dan lama kerja yang dikarang", () => {
    const problems = findUnsupportedClaims("Saya menguasai GraphQL, bergelar magister, dan berpengalaman 8 tahun.", profile, job);
    expect(problems).toEqual(["keahlian: GraphQL", "gelar: s2", "pengalaman: 8 tahun"]);
  });
  it.each(["id", "en"] as const)("surat templat (%s) tidak menyebut keahlian yang tidak dimiliki", (language) => {
    const letter = localLetter(profile, { ...job, language });
    expect(letter).not.toContain("GraphQL");
    expect(letter).toContain("React");
    expect(findUnsupportedClaims(letter, profile, job)).toEqual([]);
  });
});
