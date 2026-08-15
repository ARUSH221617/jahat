import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";

/**
 * V1 — AI Copilot (pgvector).
 * Vector-search over video transcripts, returning the exact second to jump to.
 */

export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;

interface CopilotConfig {
  apiKey: string;
  baseUrl: string;
}

async function getCopilotConfig(): Promise<CopilotConfig> {
  const apiKey =
    (await getSetting("OPENROUTER_API_KEY")) ||
    process.env.OPENROUTER_API_KEY ||
    "";
  const baseUrl =
    process.env.OPENROUTER_API_BASE_URL || "https://openrouter.ai/api/v1";
  return { apiKey, baseUrl };
}

function sanitize(text: string): string {
  return text.replace(/[^\p{L}\p{N}\s.,!?؛،:؛'"()_-]/gu, " ").slice(0, 8000);
}

/** Embed a text string via the provider (OpenAI-compatible /embeddings). */
export async function embedTexts(inputs: string[]): Promise<number[][]> {
  const { apiKey, baseUrl } = await getCopilotConfig();
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");

  const body: Record<string, unknown> = {
    model: EMBEDDING_MODEL,
    input: inputs,
  };

  // OpenRouter forwards unknown params; decide per-provider body. OpenRouter
  // accepts the standard OpenAI shape.
  const res = await fetch(`${baseUrl}/embeddings`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`embedding call failed: ${res.status} ${detail}`);
  }

  const data = await res.json();
  const rows = data?.data as Array<{ embedding: number[] }>;
  if (!Array.isArray(rows)) {
    throw new Error("embedding response malformed");
  }
  return rows.map((r) => r.embedding);
}

/** Embed a single string. */
export async function embedText(input: string): Promise<number[]> {
  const [vec] = await embedTexts([sanitize(input)]);
  return vec;
}

/**
 * Ingest transcript segments for a lesson, chunking + embedding + storing
 * rows in TranscriptChunk (embedding vector(1536)).
 */
export async function ingestTranscript(opts: {
  lessonId: string;
  text: string;
}): Promise<{ chunks: number }> {
  const { lessonId, text } = opts;
  // Simple sliding-window chunking (~180 words with 40-word overlap).
  const sentences = text
    .split(/(?<=[.!؟?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const windowWords = 180;
  const overlapWords = 40;

  const chunks: Array<{ text: string; startIdx: number }> = [];
  let window: string[] = [];
  let windowStart = 0;
  let wordCount = 0;

  const flush = (start: number) => {
    if (window.length === 0) return;
    chunks.push({ text: window.join(" "), startIdx: start });
    // keep the tail words for overlap
    const keep = Math.max(0, window.length - overlapWords);
    window = window.slice(keep);
    wordCount = wordCount - (windowStart === start ? keep : 0);
    windowStart = start + keep;
  };

  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    const words = s.split(/\s+/);
    if (window.length && wordCount + words.length > windowWords) flush(windowStart);
    window.push(s);
    wordCount += words.length;
  }
  if (window.length) chunks.push({ text: window.join(" "), startIdx: windowStart });

  const cleaned = chunks.map((c) => sanitize(c.text));
  const vectors = await embedTexts(cleaned);

  if (chunks.length !== vectors.length) {
    throw new Error("embedding count mismatch");
  }

  // Clear prior chunks for a clean re-ingest.
  await db.transcriptChunk.deleteMany({ where: { lessonId } });

  type IngestRow = {
    lessonId: string;
    text: string;
    startSecond: number;
    endSecond: number | null;
    embedding: number[];
  };

  const rows: IngestRow[] = chunks.map((c, i) => ({
    lessonId,
    text: c.text,
    startSecond: 0, // replaced below via naive proportional mapping
    endSecond: null,
    embedding: vectors[i],
  }));

  // Placeholder timestamps: estimate uniform coverage (caller can refine).
  const totalWords = rows.reduce((acc, r) => acc + r.text.split(/\s+/).length, 0) || 1;
  let cursor = 0;
  const lesson = await db.courseLesson.findUnique({
    where: { id: lessonId },
    select: { duration: true },
  });
  const durationSec = (lesson?.duration || 0) * 60;
  for (const r of rows) {
    const words = r.text.split(/\s+/).length;
    const seg = durationSec * (words / totalWords);
    r.startSecond = Math.round(cursor);
    r.endSecond = Math.round(cursor + seg);
    cursor += seg;
  }

  // Prisma's typed client cannot write an Unsupported(vector) scalar, so we
  // insert via raw SQL with the pg adapter binding each value.
  await db.transcriptChunk.deleteMany({ where: { lessonId } });

  const vectorLiteral = (vec: number[]) => "[" + vec.join(",") + "]";
  const inserts = rows
    .map(
      (r, i) =>
        `($${i * 4 + 1}::text, $${i * 4 + 2}::text, $${i * 4 + 3}::int, $${i * 4 + 4}::int, $${i * 4 + 5}::text::vector)`,
    )
    .join(", ");

  const params: unknown[] = [];
  rows.forEach((r) => {
    params.push(r.lessonId, r.text, r.startSecond, r.endSecond, vectorLiteral(r.embedding));
  });

  await db.$queryRawUnsafe(
    `INSERT INTO "TranscriptChunk" ("lessonId", text, "startSecond", "endSecond", embedding)
     VALUES ${inserts}`,
    ...params,
  );

  return { chunks: rows.length };
}

/** Cosine-nearest transcript chunks for a query. Returns seconds to jump to. */
export async function searchCopilot(opts: {
  lessonId?: string;
  query: string;
  topK?: number;
}): Promise<
  Array<{ lessonId: string; text: string; startSecond: number; endSecond: number | null; score: number }>
> {
  const topK = Math.max(1, Math.min(opts.topK || 5, 10));
  const queryVec = await embedText(opts.query);
  const vector = "[" + queryVec.join(",") + "]";

  const lessonFilter = opts.lessonId ? `WHERE "lessonId" = $1` : "";
  const params = opts.lessonId ? [opts.lessonId] : [];

  const rows: Array<{
    lessonId: string;
    text: string;
    startSecond: number;
    endSecond: number | null;
    score: number;
  }> = await db.$queryRawUnsafe(
    `SELECT "lessonId", text, "startSecond", "endSecond",
            1 - ("embedding" <=> $${params.length + 1}::vector) AS score
     FROM "TranscriptChunk"
     ${lessonFilter}
     ORDER BY "embedding" <=> $${params.length + 1}::vector
     LIMIT ${topK}`,
    ...params,
    vector,
  );

  return rows;
}
