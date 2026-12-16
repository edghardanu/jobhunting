import { detectCities } from "../constants/cities";
import type { EducationId } from "../constants/options";
import { POSITIONS } from "../constants/positions";
import { detectSkills, uniqueSkills } from "../constants/skills";
import type { CvExtraction, EducationItem, ExperienceItem } from "./types";

/** Pembaca CV berbasis aturan: dipakai saat AI tidak aktif atau gagal. */

const MONTHS: Record<string, number> = {
  jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4,
  mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, ags: 8, agustus: 8, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, okt: 10, oct: 10, oktober: 10, october: 10, nov: 11, november: 11, nop: 11,
  des: 12, dec: 12, desember: 12, december: 12,
};

const SECTIONS: [string, RegExp][] = [
  ["ringkasan", /^(?:ringkasan|tentang (?:saya|diri)|profil(?: singkat| saya)?|summary|about(?: me)?|professional summary|profile|objective)$/i],
  ["pengalaman", /^(?:pengalaman(?: kerja| profesional| magang)?|riwayat pekerjaan|(?:work|professional|working)? ?experiences?|employment(?: history)?|work history|career history)$/i],
  ["pendidikan", /^(?:pendidikan(?: formal)?|riwayat pendidikan|latar belakang pendidikan|educations?|academic background|educational background)$/i],
  ["keahlian", /^(?:keahlian|kemampuan|keterampilan|kompetensi|(?:hard |soft |technical |key )?skills?(?: & tools| and tools)?|tools|teknologi|core competencies|expertise)$/i],
  ["lain", /^(?:sertifikat|sertifikasi|certifications?|certificates?|pelatihan|trainings?|organisasi|pengalaman organisasi|organizations?|proyek|projects?|portofolio|portfolio|bahasa|languages?|hobi|hobby|interests?|referensi|references?|penghargaan|awards?|kontak|contact|data (?:pribadi|diri)|personal (?:data|information))$/i],
];

const MONTH_NAME = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DATE = `(?:(?:${MONTH_NAME})\\.?\\s+\\d{4}|\\d{1,2}[/.]\\d{4}|\\d{4})`;
const NOW_WORD = "sekarang|saat ini|kini|present|now|current|ongoing";
const RANGE = new RegExp(`(${DATE})\\s*(?:-|–|—|to|s/d|sd|sampai|hingga|until)\\s*(${DATE}|${NOW_WORD})`, "i");

function toMonth(raw: string, isEnd: boolean): string {
  const text = raw.trim().toLowerCase().replace(".", " ").replace(/\s+/g, " ");
  if (new RegExp(`^(?:${NOW_WORD})$`).test(text)) return "sekarang";
  const numeric = raw.match(/^(\d{1,2})[/.](\d{4})$/);
  if (numeric) return `${numeric[2]}-${numeric[1].padStart(2, "0")}`;
  const year = text.match(/\d{4}/)?.[0] ?? "";
  const month = MONTHS[text.split(" ")[0]];
  return `${year}-${String(month ?? (isEnd ? 12 : 1)).padStart(2, "0")}`;
}

const COMPANY_HINT = /\b(?:PT|CV|UD|Tbk|Inc|Ltd|LLC|Corp|Bank|Universitas|Yayasan|Group|Studio|Indonesia|Koperasi|Dinas|Kementerian|RS|RSUD)\b\.?/;
const isPosition = (text: string) => {
  const t = text.toLowerCase();
  return (
    POSITIONS.some((p) => t.includes(p.label.toLowerCase()) || p.aliases.some((a) => a.length > 3 && t.includes(a))) ||
    /\b(?:staff?|staf|manager|engineer|developer|analyst|officer|intern|magang|supervisor|lead|specialist|coordinator|koordinator|asisten|assistant|admin|designer|konsultan|consultant|operator|teknisi|sales|executive)\b/i.test(text)
  );
};

function splitHeader(lines: string[]): { title: string; company: string } {
  const parts = lines
    .flatMap((l) => l.split(/\s+[|–—-]\s+|\s{2,}|,\s+(?=PT|CV)|\s+(?:di|at|@)\s+(?=[A-Z])/))
    .map((p) => p.replace(/^[\s•·\-–|,:()]+|[\s\-–|,:()]+$/g, ""))
    .filter((p) => p.length > 1);
  const title = parts.find((p) => isPosition(p) && !COMPANY_HINT.test(p)) ?? parts.find(isPosition) ?? "";
  const company = parts.find((p) => p !== title && COMPANY_HINT.test(p)) ?? parts.find((p) => p !== title) ?? "";
  return { title: title || (company ? "" : (parts[0] ?? "")), company };
}

const isBullet = (line: string) => /^[•·▪●○*\-–]\s?/.test(line);

function parseExperiences(lines: string[]): ExperienceItem[] {
  const anchors = lines.flatMap((line, i) => (RANGE.test(line) ? [i] : []));
  return anchors.map((at, n) => {
    const range = lines[at].match(RANGE)!;
    const rest = lines[at].replace(RANGE, "").replace(/^[\s|,()–-]+|[\s|,()–-]+$/g, "").trim();
    const previousEnd = n === 0 ? 0 : anchors[n - 1] + 1;

    // Judul biasanya berada sampai dua baris di atas tanggal, atau sebaris dengannya.
    const above: string[] = [];
    for (let i = at - 1; i >= previousEnd && above.length < 2; i--) {
      if (isBullet(lines[i]) || lines[i].length > 90 || /[.;]$/.test(lines[i])) break;
      above.unshift(lines[i]);
    }
    const header = rest ? [rest, ...above.slice(rest && isPosition(rest) && COMPANY_HINT.test(rest) ? 2 : -1)] : above;
    const nextAnchor = anchors[n + 1] ?? lines.length;
    const below = lines.slice(at + 1, nextAnchor);
    let { title, company } = splitHeader(header);
    if ((!title || !company) && below[0] && !isBullet(below[0]) && below[0].length < 80) {
      const extra = splitHeader([below[0]]);
      if (!title && extra.title) title = extra.title;
      if (!company && (extra.company || extra.title)) company = extra.company || extra.title;
      below.shift();
    }
    const description: string[] = [];
    below.forEach((line, i) => {
      // Baris terakhir sebelum entri berikutnya bisa jadi judul entri itu.
      const belongsToNext =
        anchors[n + 1] !== undefined && i >= below.length - 2 && !isBullet(line) && line.length < 90 && !/[.;]$/.test(line) && (isPosition(line) || COMPANY_HINT.test(line));
      if (!belongsToNext) description.push(line.replace(/^[•·▪●○*\-–]\s?/, ""));
    });
    return {
      title: title.slice(0, 160),
      company: company.slice(0, 160),
      start: toMonth(range[1], false),
      end: toMonth(range[2], true),
      description: description.join("\n").slice(0, 2000),
    };
  });
}

const LEVELS: [EducationId, RegExp][] = [
  ["s3", /\b(?:S-?3|Doktor(?:al)?|Ph\.?\s?D|Doctorate|Doctor of)\b/i],
  ["s2", /\b(?:S-?2|Magister|Master(?:'s)?|M\.(?:Sc|Kom|M|T|Si|Ak|Hum|Pd|H)|MBA)(?![\p{L}])/iu],
  ["s1", /\b(?:S-?1|D-?(?:4|IV)|Sarjana(?: Terapan)?|Bachelor(?:'s)?|S\.(?:Kom|T|E|Ak|H|Psi|Pd|Si|Sos|I\.Kom|Ds|Farm|Ked|M)|B\.(?:Sc|A|Eng)|Undergraduate)(?![\p{L}])/iu],
  ["d3", /\b(?:D-?(?:3|III)|Diploma(?: 3| III)?|A\.Md|Ahli Madya|Associate Degree)(?![\p{L}])/iu],
  ["sma", /\b(?:SMA|SMK|SMAN|SMKN|MA|MAN|SMU|STM|Senior High School|High School|Vocational High School)\b/],
];

const INSTITUTION = /\b(?:Universitas|Univ\.?|University|Institut|Institute|Politeknik|Polytechnic|Sekolah Tinggi|Akademi|STMIK|STIE|STIKES|STT|UPN|UIN|SMA|SMK|SMAN|SMKN|MAN|High School|College)\b/i;

export function detectEducationLevel(text: string): EducationId | null {
  return LEVELS.find(([, re]) => re.test(text))?.[0] ?? null;
}

function parseEducations(lines: string[]): EducationItem[] {
  const anchors = lines.flatMap((line, i) => (INSTITUTION.test(line) ? [i] : []));
  return anchors.slice(0, 5).map((at, n) => {
    const before = at > 0 && !anchors.includes(at - 1) && (n === 0 || at - 1 > anchors[n - 1] + 1) ? [lines[at - 1]] : [];
    const block = [...before, ...lines.slice(at, anchors[n + 1] ?? at + 4)];
    const text = block.join(" | ");
    const institution = lines[at].replace(RANGE, "").split(/\s+[|–—]\s+|\s{2,}|\s-\s|,/).find((p) => INSTITUTION.test(p)) ?? lines[at];
    const university = /Universitas|Univ|University|Institut|Sekolah Tinggi|STMIK|STIE|UPN|UIN/i.test(institution);
    const major = text.match(/(?:jurusan|program studi|prodi|major(?:ing)? in|bachelor of|sarjana|S-?1|D-?3|D-?4|S-?2|magister|master of)\s*:?\s*([\p{L}&/ ]{3,60})/iu)?.[1] ?? "";
    return {
      institution: institution.trim().slice(0, 200),
      major: major.trim().slice(0, 200),
      level: detectEducationLevel(text) ?? (university ? "s1" : null),
      year: (text.match(/\b(?:19|20)\d{2}\b/g) ?? []).at(-1) ?? "",
    };
  });
}

export const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
export const PHONE_RE = /(?:\+?62|0)[\s.-]?8\d{1,3}[\s.-]?\d{3,4}[\s.-]?\d{3,5}/;

function findName(lines: string[]) {
  for (const line of lines.slice(0, 8)) {
    const clean = line.split(/\s{2,}|\||,/)[0].trim();
    if (EMAIL_RE.test(line) || /\d|:|\//.test(clean)) continue;
    if (/curriculum|vitae|resume|riwayat hidup|lamaran/i.test(clean) || SECTIONS.some(([, re]) => re.test(clean))) continue;
    const words = clean.split(/\s+/);
    if (words.length > 5 || clean.length < 3 || clean.length > 60 || !/^[\p{L}.' -]+$/u.test(clean)) continue;
    if (isPosition(clean)) continue;
    // CV sering memakai huruf besar semua untuk nama.
    return clean === clean.toUpperCase()
      ? clean.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase())
      : clean;
  }
  return "";
}

export function parseCvLocally(text: string): CvExtraction {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/ /g, " ").trim()).filter(Boolean);
  const sections: Record<string, string[]> = { kepala: [] };
  let current = "kepala";
  for (const line of lines) {
    const heading = line.replace(/[:_\-–—\s]+$/g, "").trim();
    const found = heading.length <= 40 ? SECTIONS.find(([, re]) => re.test(heading)) : undefined;
    if (found) {
      current = found[0];
      sections[current] ??= [];
    } else {
      (sections[current] ??= []).push(line);
    }
  }

  const listed = (sections.keahlian ?? [])
    .flatMap((l) => l.replace(/^[\p{L} &/]{2,30}:\s*/u, "").split(/[,;•·|]|\s{2,}/))
    .map((s) => s.replace(/^[\s\-–*▪●○]+|[\s.]+$/g, ""))
    .filter((s) => s.length >= 2 && s.length <= 32 && s.split(/\s+/).length <= 3 && /\p{L}/u.test(s));

  const head = sections.kepala.slice(0, 12).join("\n");
  return {
    fullName: findName(lines),
    email: text.match(EMAIL_RE)?.[0] ?? "",
    phone: (text.match(PHONE_RE)?.[0] ?? "").replace(/[\s.-]/g, ""),
    city: detectCities(head)[0] ?? "",
    summary: (sections.ringkasan ?? []).join(" ").slice(0, 800),
    skills: uniqueSkills([...detectSkills(text), ...listed]).slice(0, 40),
    experiences: parseExperiences(sections.pengalaman ?? []).slice(0, 12),
    educations: parseEducations(sections.pendidikan ?? []),
  };
}
