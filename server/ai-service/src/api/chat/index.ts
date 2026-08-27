import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { streamText } from 'ai';
import { modelProviderManager } from '../../providers/index.js';
import { ragEngine } from '../../rag/index.js';

export const chatRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.post('/stream', async (request, reply) => {
    const { messages, courseId, lessonId } = request.body as {
      messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
      courseId?: string;
      lessonId?: string;
    };

    if (!messages || !Array.isArray(messages)) {
      return reply.status(400).send({ error: 'Invalid messages format' });
    }

    const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content || '';

    // Retrieve contextual knowledge chunks via RAG
    let ragContext = '';
    if (lastUserMessage) {
      const chunks = await ragEngine.search(lastUserMessage, {
        limit: 3,
        courseId,
        lessonId,
      });

      if (chunks.length > 0) {
        ragContext = `\n\nRelevant Educational Knowledge:\n${chunks
          .map((c, i) => `[Source ${i + 1}: ${c.title}]\n${c.content}`)
          .join('\n\n')}`;
      }
    }

    const systemPrompt = `You are Jahat AI Tutor, a patient, knowledgeable, and engaging educational assistant.
Guide students step-by-step, verify understanding, and explain complex concepts simply.${ragContext}`;

    try {
      const { result: streamResult } = await modelProviderManager.executeWithFallback(
        async (model) => {
          return streamText({
            model,
            system: systemPrompt,
            messages,
          });
        }
      );

      reply.raw.setHeader('Content-Type', 'text/plain; charset=utf-8');
      reply.raw.setHeader('Transfer-Encoding', 'chunked');
      reply.raw.setHeader('Cache-Control', 'no-cache');
      reply.raw.setHeader('Connection', 'keep-alive');

      for await (const chunk of streamResult.textStream) {
        reply.raw.write(chunk);
      }
      reply.raw.end();
    } catch (err: any) {
      request.log.error(err);
      if (!reply.raw.headersSent) {
        return reply.status(500).send({ error: 'AI generation failed', details: err.message });
      }
      reply.raw.end();
    }
  });
};
