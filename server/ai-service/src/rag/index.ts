import pg from 'pg';
import { OpenAI } from 'openai';

const { Pool } = pg;

export interface KnowledgeChunk {
  id: string;
  sourceType: 'course' | 'chapter' | 'lesson' | 'article' | 'custom';
  sourceId: string;
  title: string;
  content: string;
  similarity?: number;
  metadata?: Record<string, any>;
}

export class RagEngine {
  private pool: pg.Pool;
  private openai: OpenAI;
  private embeddingModel: string;

  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/jahat',
      max: 10,
    });
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is required');
    }
    this.openai = new OpenAI({
      apiKey,
      baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    });
    this.embeddingModel = process.env.EMBEDDING_MODEL || 'text-embedding-3-small';
  }

  /**
   * Generate vector embedding for text
   */
  public async generateEmbedding(text: any): Promise<number[]> {
    let rawText = '';
    if (typeof text === 'string') {
      rawText = text;
    } else if (Array.isArray(text)) {
      rawText = text
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part && typeof part.text === 'string') return part.text;
          return '';
        })
        .filter(Boolean)
        .join(' ');
    } else if (text && typeof text === 'object') {
      rawText = typeof text.text === 'string' ? text.text : '';
    } else {
      rawText = String(text || '');
    }

    const cleanText = rawText.replace(/\n+/g, ' ').trim();
    if (!cleanText) {
      return new Array(1536).fill(0);
    }
    try {
      const response = await this.openai.embeddings.create({
        model: this.embeddingModel,
        input: cleanText,
      });
      return response.data[0].embedding;
    } catch (err: any) {
      // Upstream provider (e.g. 9Router) does not support OpenAI embeddings; skip RAG gracefully
      return new Array(1536).fill(0);
    }
  }

  /**
   * Semantic vector search across course transcripts and knowledge chunks
   */
  public async search(
    query: any,
    options: {
      limit?: number;
      minSimilarity?: number;
      courseId?: string;
      lessonId?: string;
    } = {}
  ): Promise<KnowledgeChunk[]> {
    const { limit = 5, minSimilarity = 0.5, lessonId } = options;
    const queryVector = await this.generateEmbedding(query);
    const isZeroVector = queryVector.every((v) => v === 0);
    if (isZeroVector) {
      return [];
    }
    const vectorString = `[${queryVector.join(',')}]`;

    try {
      // Query CourseLessonTranscript embeddings with pgvector cosine distance
      let querySql = `
        SELECT 
          t.id,
          'lesson' AS "sourceType",
          t."lessonId" AS "sourceId",
          l.title AS title,
          t.text AS content,
          1 - (t.embedding <=> $1::vector) AS similarity,
          json_build_object('startSecond', t."startSecond", 'endSecond', t."endSecond") AS metadata
        FROM "CourseLessonTranscript" t
        JOIN "CourseLesson" l ON t."lessonId" = l.id
        WHERE t.embedding IS NOT NULL
      `;

      const params: any[] = [vectorString];

      if (lessonId) {
        params.push(lessonId);
        querySql += ` AND t."lessonId" = $${params.length}`;
      }

      querySql += `
        AND 1 - (t.embedding <=> $1::vector) >= ${minSimilarity}
        ORDER BY t.embedding <=> $1::vector ASC
        LIMIT ${limit};
      `;

      const { rows } = await this.pool.query(querySql, params);

      return rows.map((r) => ({
        id: r.id,
        sourceType: r.sourceType,
        sourceId: r.sourceId,
        title: r.title,
        content: r.content,
        similarity: parseFloat(r.similarity),
        metadata: r.metadata,
      }));
    } catch (err: any) {
      console.error('[RAG] Error querying vector database:', err?.message || err);
      return [];
    }
  }

  /**
   * Store transcript / chunk with embedding
   */
  public async storeLessonChunk(
    lessonId: string,
    text: string,
    startSecond: number = 0,
    endSecond?: number
  ): Promise<void> {
    const embedding = await this.generateEmbedding(text);
    const vectorString = `[${embedding.join(',')}]`;

    await this.pool.query(
      `
      INSERT INTO "CourseLessonTranscript" ("id", "lessonId", "text", "startSecond", "endSecond", "embedding", "createdAt")
      VALUES (gen_random_uuid(), $1, $2, $3, $4, $5::vector, NOW())
      `,
      [lessonId, text, startSecond, endSecond || null, vectorString]
    );
  }

  public async close() {
    await this.pool.end();
  }
}

export const ragEngine = new RagEngine();
