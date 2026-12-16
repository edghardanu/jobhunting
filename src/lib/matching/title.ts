import { POSITIONS } from "../constants/positions";

const normalize = (text: string) =>
  ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}&+#/]+/gu, " ")
    .replace(/\//g, " / ")
    .replace(/\s+/g, " ")
    .trim()} `;

const INDEX = POSITIONS.map((p) => ({
  label: p.label,
  group: p.group,
  terms: [p.label, ...p.aliases].map(normalize),
}));

const STOP = new Set([
  "staff", "staf", "junior", "senior", "jr", "sr", "lead", "officer", "specialist", "intern", "magang", "executive",
  "and", "dan", "the", "for", "untuk", "of", "i", "ii", "wfh", "remote", "hybrid", "full", "time", "&", "/",
]);

const tokens = (text: string) => normalize(text).trim().split(" ").filter((t) => t.length > 1 && !STOP.has(t));

/** Posisi baku yang disebut pada sebuah judul. */
export function canonicalPositions(title: string) {
  const text = normalize(title);
  return INDEX.filter((p) => p.terms.some((term) => text.includes(term)));
}

/** Kemiripan dua judul pekerjaan, 0 sampai 1. */
export function titleSimilarity(a: string, b: string) {
  const ta = new Set(tokens(a));
  const tb = new Set(tokens(b));
  const shared = [...ta].filter((t) => tb.has(t)).length;
  const overlap = ta.size && tb.size ? shared / Math.min(ta.size, tb.size) : 0;
  const pa = canonicalPositions(a);
  const pb = canonicalPositions(b);
  const samePosition = pa.some((x) => pb.some((y) => x.label === y.label));
  const sameGroup = pa.some((x) => pb.some((y) => x.group === y.group));
  return Math.max(samePosition ? 1 : 0, overlap * (pa.length && pb.length && !samePosition ? 0.6 : 0.9), sameGroup ? 0.35 : 0);
}
