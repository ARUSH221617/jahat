import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { generateObject } from 'ai';
import { z } from 'zod';
import { modelProviderManager } from '../../providers/index.js';
import { ragEngine } from '../../rag/index.js';

const QuizSchema = z.object({
  title: z.string().describe('Quiz title'),
  description: z.string().describe('Short explanation of quiz scope'),
  questions: z.array(
    z.object({
      id: z.string().describe('Unique question identifier'),
      text: z.string().describe('The question text in Persian/English depending on context'),
      options: z.array(
        z.object({
          id: z.string().describe('Option letter (A, B, C, D)'),
          text: z.string().describe('Option content text'),
        })
      ),
      correctOptionId: z.string().describe('Correct option ID (e.g. A, B, C, or D)'),
      explanation: z.string().describe('Educational justification for why this option is correct'),
      difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
    })
  ),
});

export const quizRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.post('/generate', async (request, reply) => {
    const { topic, courseId, lessonId, numQuestions = 5, difficulty = 'MEDIUM' } = request.body as {
      topic?: string;
      courseId?: string;
      lessonId?: string;
      numQuestions?: number;
      difficulty?: 'EASY' | 'MEDIUM' | 'HARD';
    };

    if (!topic && !lessonId && !courseId) {
      return reply.status(400).send({ error: 'Provide at least topic, courseId, or lessonId' });
    }

    let contextualContent = '';
    if (topic || lessonId) {
      const chunks = await ragEngine.search(topic || 'course overview', {
        limit: 4,
        courseId,
        lessonId,
      });
      if (chunks.length > 0) {
        contextualContent = chunks.map((c) => c.content).join('\n\n');
      }
    }

    const prompt = `Generate a ${difficulty} difficulty educational quiz with exactly ${numQuestions} multiple-choice questions.
Topic/Context:
${topic || 'Course material'}

Reference materials:
${contextualContent || 'General domain knowledge'}

Ensure:
- 4 clear options (A, B, C, D) per question
- 1 unambiguous correct answer
- Detailed pedagogical explanations
- Formatted accurately according to the schema`;

    try {
      const { result } = await modelProviderManager.executeWithFallback(async (model) => {
        return generateObject({
          model,
          schema: QuizSchema,
          prompt,
        });
      });

      return reply.send({
        success: true,
        data: result.object,
      });
    } catch (err: any) {
      request.log.error(err);
      return reply.status(500).send({ error: 'Quiz generation failed', details: err.message });
    }
  });
};
