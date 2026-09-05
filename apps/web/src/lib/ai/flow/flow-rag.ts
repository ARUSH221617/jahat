import { db } from "@/lib/db";
import { ExtractedChunk } from "./flow-ingestion";
import { SiteEntityLink } from "@/app/(admin)/admin/planner/new/flow/types";

export interface KnowledgeMatch {
  chunk: ExtractedChunk;
  score: number;
}

export interface FlowRagContext {
  relevantChunks: Array<{
    sourceName: string;
    sourceType: string;
    text: string;
    score: number;
  }>;
  suggestedSiteEntities: SiteEntityLink[];
  existingArticles: Array<{
    id: string;
    title: string;
    slug: string;
  }>;
}

/**
 * Calculates lexical / keyword overlap score between query and text
 */
export function calculateLexicalSimilarity(query: string, text: string): number {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2);

  const queryWords = clean(query);
  const textWords = new Set(clean(text));

  if (queryWords.length === 0 || textWords.size === 0) return 0;

  let matched = 0;
  for (const word of queryWords) {
    if (textWords.has(word)) {
      matched += 1;
    }
  }

  return Number((matched / queryWords.length).toFixed(3));
}

/**
 * Performs hybrid search over extracted chunks and site entities
 */
export async function searchFlowKnowledge(params: {
  query: string;
  chunks: ExtractedChunk[];
  maxChunks?: number;
  includeSiteContent?: boolean;
}): Promise<FlowRagContext> {
  const { query, chunks, maxChunks = 6, includeSiteContent = true } = params;

  // 1. Search across in-memory / ingested source chunks
  const scoredChunks: KnowledgeMatch[] = [];
  for (const chunk of chunks) {
    const score = calculateLexicalSimilarity(query, chunk.text);
    scoredChunks.push({ chunk, score });
  }

  scoredChunks.sort((a, b) => b.score - a.score);
  const topChunks = scoredChunks.slice(0, maxChunks).map((m) => ({
    sourceName: m.chunk.sourceName,
    sourceType: m.chunk.sourceType,
    text: m.chunk.text,
    score: m.score,
  }));

  const suggestedSiteEntities: SiteEntityLink[] = [];
  const existingArticles: Array<{ id: string; title: string; slug: string }> = [];

  if (includeSiteContent) {
    try {
      // 2. Fetch existing published posts
      const posts = await db.post.findMany({
        where: { status: "PUBLISHED" },
        select: {
          id: true,
          title: true,
          slug: true,
          metaTitle: true,
          excerpt: true,
        },
        take: 30,
        orderBy: { publishedAt: "desc" },
      });

      for (const p of posts) {
        existingArticles.push({
          id: p.id,
          title: p.title,
          slug: p.slug,
        });

        const relevance = calculateLexicalSimilarity(query, `${p.title} ${p.metaTitle || ""} ${p.excerpt || ""}`);
        if (relevance > 0.15 || suggestedSiteEntities.length < 3) {
          suggestedSiteEntities.push({
            type: "post",
            id: p.id,
            title: p.title,
            slug: p.slug,
            anchorSuggestion: p.title,
            relevanceScore: relevance,
          });
        }
      }

      // 3. Fetch courses
      const courses = await db.course.findMany({
        include: {
          product: {
            select: {
              id: true,
              title: true,
              slug: true,
              description: true,
            },
          },
        },
        take: 15,
      });

      for (const c of courses) {
        if (!c.product) continue;
        const relevance = calculateLexicalSimilarity(query, `${c.product.title} ${c.product.description || ""}`);
        if (relevance > 0.1 || suggestedSiteEntities.filter((e) => e.type === "course").length < 2) {
          suggestedSiteEntities.push({
            type: "course",
            id: c.product.id,
            title: c.product.title,
            slug: c.product.slug || c.product.id,
            anchorSuggestion: `دوره تخصصی ${c.product.title}`,
            relevanceScore: relevance,
          });
        }
      }
    } catch (err) {
      console.warn("[flow-rag] Failed to query site entities from DB:", err);
    }
  }

  return {
    relevantChunks: topChunks,
    suggestedSiteEntities: suggestedSiteEntities.slice(0, 8),
    existingArticles: existingArticles.slice(0, 20),
  };
}
