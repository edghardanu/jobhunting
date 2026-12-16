import { createHash } from "node:crypto";
import { EMBEDDING_DIMENSIONS } from "../db/schema";
import { env } from "../env";
import { log } from "../log";
import { canonicalPositions } from "../matching/title";

export const LOCAL_EMBEDDING = "lokal-v1";
const VOYAGE_MODEL = "voyage-3.5";

export const embeddingModel = () => (env.VOYAGE_API_KEY ? VOYAGE_MODEL : LOCAL_EMBEDDING);

export type EmbedInput = { title: string; skills: string[]; text?: string };
export type Embedded = { vector: number[]; model: string };

function bucket(feature: string) {
  const hash = createHash("md5").update(feature).digest();
  return { index: hash.readUInt32LE(0) % EMBEDDING_DIMENSIONS, sign: hash[4] % 2 ? 1 : -1 };
}

/** Embedding lokal deterministik: posisi baku, kata judul, potongan huruf, dan keahlian. */
export function embedLocally(input: EmbedInput): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
  const add = (feature: string, weight: number) => {
    const { index, sign } = bucket(feature);
    vector[index] += sign * weight;
  };
  for (const p of canonicalPositions(input.title)) {
    add(`posisi:${p.label}`, 3);
    add(`grup:${p.group}`, 1.2);
  }
  const words = input.title.toLowerCase().match(/[\p{L}\p{N}+#]{2,}/gu) ?? [];
  for (const word of new Set(words)) {
    add(`kata:${word}`, 1);
    for (let i = 0; i + 3 <= word.length; i++) add(`tri:${word.slice(i, i + 3)}`, 0.25);
  }
  for (const skill of input.skills.slice(0, 40)) add(`ahli:${skill.toLowerCase()}`, 0.8);
  const norm = Math.hypot(...vector) || 1;
  return vector.map((v) => v / norm);
}

const toText = (i: EmbedInput) => [i.title, i.skills.join(", "), i.text ?? ""].filter(Boolean).join("\n").slice(0, 4000);

/** Embedding untuk banyak masukan sekaligus, dengan cadangan lokal. */
export async function embed(inputs: EmbedInput[], type: "query" | "document"): Promise<Embedded[]> {
  if (env.VOYAGE_API_KEY && inputs.length) {
    try {
      const out: Embedded[] = [];
      for (let i = 0; i < inputs.length; i += 100) {
        const response = await fetch("https://api.voyageai.com/v1/embeddings", {
          method: "POST",
          headers: { Authorization: `Bearer ${env.VOYAGE_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            input: inputs.slice(i, i + 100).map(toText),
            model: VOYAGE_MODEL,
            input_type: type,
            output_dimension: EMBEDDING_DIMENSIONS,
          }),
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) throw new Error(`Voyage ${response.status}`);
        const body = (await response.json()) as { data: { embedding: number[]; index: number }[] };
        for (const d of body.data.sort((a, b) => a.index - b.index)) out.push({ vector: d.embedding, model: VOYAGE_MODEL });
      }
      return out;
    } catch (error) {
      log("warn", "embedding.cadangan_lokal", { message: String(error) });
    }
  }
  return inputs.map((i) => ({ vector: embedLocally(i), model: LOCAL_EMBEDDING }));
}

export function cosine(a: number[], b: number[]) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** Kemiripan 0 sampai 1. Rentang tiap model berbeda, jadi dinormalkan. */
export function similarity(a: Embedded | null, b: Embedded | null): number | null {
  if (!a || !b || a.model !== b.model) return null;
  const [low, high] = a.model === LOCAL_EMBEDDING ? [0.05, 0.6] : [0.35, 0.75];
  return Math.min(1, Math.max(0, (cosine(a.vector, b.vector) - low) / (high - low)));
}
