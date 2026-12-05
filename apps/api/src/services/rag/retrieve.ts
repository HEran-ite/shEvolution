import type { LLMProvider } from "../ai/provider.js";
import { LAW_CHUNKS, type LawChunk } from "./law-seed.js";

/** Local hash embedding — avoids Gemini embed free-tier TPM limits on large guides. */
const EMBED_DIM = 384;

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 2);
}

function localEmbed(text: string): number[] {
  const v = new Array<number>(EMBED_DIM).fill(0);
  for (const t of tokenize(text)) {
    let h = 2166136261;
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    v[(h >>> 0) % EMBED_DIM]! += 1;
    // bigram boost
    if (t.length >= 4) {
      const bi = t.slice(0, 4);
      let h2 = 0;
      for (let i = 0; i < bi.length; i++) h2 = (h2 * 31 + bi.charCodeAt(i)) >>> 0;
      v[h2 % EMBED_DIM]! += 0.5;
    }
  }
  let norm = 0;
  for (const x of v) norm += x * x;
  norm = Math.sqrt(norm) || 1;
  return v.map((x) => x / norm);
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

let cache: LawChunk[] | null = null;

function poolForLang(lang?: string): LawChunk[] {
  if (!lang) return LAW_CHUNKS;
  const preferred = LAW_CHUNKS.filter((c) => c.lang === lang);
  const statutes = LAW_CHUNKS.filter(
    (c) => c.lang === "en" && !c.id.startsWith("rights-"),
  );
  const byId = new Map<string, LawChunk>();
  for (const c of [...preferred, ...statutes]) byId.set(c.id, c);
  return byId.size ? [...byId.values()] : LAW_CHUNKS;
}

function ensureLocalEmbeddings(): LawChunk[] {
  if (cache?.every((c) => c.embedding)) return cache!;
  cache = LAW_CHUNKS.map((c) => ({
    ...c,
    embedding: localEmbed(
      `${c.instrument} ${c.article} ${c.text.slice(0, 2000)}`,
    ),
  }));
  return cache;
}

function keywordScore(query: string, chunk: LawChunk): number {
  const q = query.toLowerCase();
  const hay = `${chunk.instrument} ${chunk.article} ${chunk.text}`.toLowerCase();
  let score = 0;
  for (const term of [
    "threat",
    "intimidation",
    "computer",
    "message",
    "surveillance",
    "defamation",
    "obscene",
    "indecent",
    "consent",
    "erasure",
    "hate",
    "women",
    "violence",
    "coercion",
    "sextortion",
    "evidence",
    "authentication",
    "admissibility",
    "electronic",
    "custody",
    "gbv",
    "tfgbv",
    "cyberstalking",
    "doxxing",
    "ewla",
    "stopncii",
    "blackmail",
    "privacy",
    "screenshot",
    "police",
    "compensation",
    "deepfake",
    "harassment",
    "haleellaa",
    "mirga",
    "doorsisuu",
    "tacaddi",
    "xuquuq",
    "hanjabaad",
    "ጥቃት",
    "መብት",
    "ዛቻ",
    "ማስረጃ",
    "ጥቕዓት",
    "መሰል",
    "ሕግ",
    "seera",
    "rights",
    "law",
  ]) {
    if (q.includes(term) && hay.includes(term)) score += 1;
  }
  if (q.includes("online") && hay.includes("computer")) score += 1;
  if (q.includes("threat") && chunk.article === "13") score += 2;
  if (q.includes("threat") && chunk.article === "580") score += 1;
  if (q.includes("threat") && chunk.article === "581") score += 1;
  if (
    chunk.id.startsWith("rights-") &&
    /(right|law|ewla|gbv|sue|report|police|መብት|ሕግ|mirga|seera|xuquuq)/i.test(q)
  ) {
    score += 1;
  }
  // Token overlap (works for Amharic / Oromo / Tigrinya / Somali without Gemini embed)
  for (const t of tokenize(query)) {
    if (t.length >= 3 && hay.includes(t)) score += 0.5;
  }
  return score;
}

/**
 * Retrieve law / rights chunks. Uses local lexical + hash vectors only —
 * does not call Gemini embed (free-tier TPM is too low for the rights guides).
 */
export async function retrieveLaw(
  _llm: LLMProvider,
  query: string,
  topK = 5,
  threshold = 0.08,
  lang?: string,
): Promise<LawChunk[]> {
  const pool = poolForLang(lang);
  const qTrim = query.trim();
  if (!qTrim) {
    // Default context: rights overview + key computer-crime article for her language
    const rights = pool.filter((c) => c.id.startsWith("rights-")).slice(0, 2);
    const statutes = pool.filter((c) => !c.id.startsWith("rights-")).slice(0, 3);
    return [...rights, ...statutes].slice(0, topK);
  }

  const keyed = pool
    .map((c) => ({ c, score: keywordScore(qTrim, c) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.c);
  if (keyed.length) return keyed;

  const all = ensureLocalEmbeddings();
  const embeddedPool = all.filter((c) => pool.some((p) => p.id === c.id));
  const qVec = localEmbed(qTrim);

  const ranked = embeddedPool
    .map((c) => ({ c, score: cosine(qVec, c.embedding || []) }))
    .filter((x) => x.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((x) => x.c);

  if (ranked.length) return ranked;

  // Soft fallback: lang rights §1–2 + Comp Art. 13
  const soft = embeddedPool
    .filter(
      (c) =>
        c.id.startsWith(`rights-${lang || "en"}-`) ||
        c.id === "comp-13" ||
        c.id === "cc-580",
    )
    .slice(0, topK);
  return soft.length ? soft : embeddedPool.slice(0, topK);
}

/** @deprecated kept for callers that previously awaited Gemini corpus embeds */
export async function ensureLawEmbeddings(
  _llm: LLMProvider,
): Promise<LawChunk[]> {
  return ensureLocalEmbeddings();
}

export function formatLawContext(chunks: LawChunk[]): string {
  if (!chunks.length) return "(none retrieved)";
  return chunks
    .map(
      (c) =>
        `[${c.instrument} §${c.article} | ${c.lang}] ${c.text} (url: ${c.url})`,
    )
    .join("\n");
}

export type Citation = { instrument: string; article: string; url: string };

export function citationsFrom(chunks: LawChunk[]): Citation[] {
  return chunks.map((c) => ({
    instrument: c.instrument,
    article: c.article,
    url: c.url,
  }));
}
