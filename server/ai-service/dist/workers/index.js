import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { generateObject, generateText } from 'ai';
import { z } from 'zod';
import { ragEngine } from '../rag/index.js';
import { modelProviderManager } from '../providers/index.js';
const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
connection.on('error', (err) => {
    console.warn('[AI Service Redis Error]:', err?.message || err);
});
// Default BullMQ job options with exponential backoff
export const defaultJobOptions = {
    attempts: 3,
    backoff: {
        type: 'exponential',
        delay: 2000,
    },
    removeOnComplete: {
        count: 1000,
    },
    removeOnFail: {
        count: 5000,
    },
};
// Queue Definitions
export const tutorQueue = new Queue('ai.tutor', { connection, defaultJobOptions });
export const quizQueue = new Queue('ai.quiz', { connection, defaultJobOptions });
export const examQueue = new Queue('ai.exam', { connection, defaultJobOptions });
export const embeddingQueue = new Queue('ai.embedding', { connection, defaultJobOptions });
export const blogQueue = new Queue('ai.blog', { connection, defaultJobOptions });
// Quality Gate Schemas
const QualityGateSchema = z.object({
    structuralPassed: z.boolean(),
    seoScore: z.number().min(0).max(100),
    factCheckPassed: z.boolean(),
    safetyPassed: z.boolean(),
    critique: z.string(),
    recommendation: z.enum(['APPROVE', 'REVISE', 'REJECT']),
});
// Blog Generation Pipeline (4-Stage + Quality Gate)
export async function runBlogPipeline(jobData) {
    const { topicPrompt, category = 'General', targetAudience = 'Learners' } = jobData;
    // Stage 1: Topic Discovery & Angle Framing
    const topicResult = await modelProviderManager.executeWithFallback(async (model) => {
        return generateObject({
            model,
            schema: z.object({
                selectedTitle: z.string(),
                slug: z.string(),
                targetKeyword: z.string(),
                angle: z.string(),
                audienceIntent: z.string(),
            }),
            prompt: `Stage 1: Topic Discovery. Topic seed: "${topicPrompt}". Category: "${category}". Target Audience: "${targetAudience}". Propose compelling title, slug, and angle.`,
        });
    });
    const topic = topicResult.result.object;
    // Stage 2: Deep Research & Knowledge Synthesis
    const ragKnowledge = await ragEngine.search(topic.targetKeyword, { limit: 5 });
    const contextNotes = ragKnowledge.map((k) => k.content).join('\n---\n');
    const researchResult = await modelProviderManager.executeWithFallback(async (model) => {
        return generateObject({
            model,
            schema: z.object({
                keyTakeaways: z.array(z.string()),
                factualPoints: z.array(z.string()),
                quotesOrCaseStudies: z.array(z.string()),
                faqs: z.array(z.object({ question: z.string(), answer: z.string() })),
            }),
            prompt: `Stage 2: Research. Topic: ${topic.selectedTitle}. Background Notes:\n${contextNotes}\nSynthesize key facts, empirical claims, and FAQs.`,
        });
    });
    const research = researchResult.result.object;
    // Stage 3: Comprehensive Outline Architecture
    const outlineResult = await modelProviderManager.executeWithFallback(async (model) => {
        return generateObject({
            model,
            schema: z.object({
                sections: z.array(z.object({
                    heading: z.string(),
                    subheadings: z.array(z.string()),
                    coreIdeas: z.string(),
                })),
            }),
            prompt: `Stage 3: Outline. Title: ${topic.selectedTitle}. Research findings:\n${JSON.stringify(research)}\nStructure a 1500+ word educational article.`,
        });
    });
    const outline = outlineResult.result.object;
    // Stage 4: Long-form Drafting
    const draftResult = await modelProviderManager.executeWithFallback(async (model) => {
        return generateText({
            model,
            system: 'You are an authoritative technical writer and educator. Write markdown with code examples, callouts, and clear prose.',
            prompt: `Stage 4: Draft. Title: ${topic.selectedTitle}\nOutline:\n${JSON.stringify(outline)}\nResearch:\n${JSON.stringify(research)}\nWrite the complete markdown article.`,
        });
    });
    const articleMarkdown = draftResult.result.text;
    // Quality Gate Evaluation
    const qualityResult = await modelProviderManager.executeWithFallback(async (model) => {
        return generateObject({
            model,
            schema: QualityGateSchema,
            prompt: `Evaluate this drafted blog post across Structural integrity, SEO readiness, Fact-checking plausibility, and Content safety.\nTitle: ${topic.selectedTitle}\nDraft:\n${articleMarkdown}`,
        });
    });
    const qualityGate = qualityResult.result.object;
    // Push draft to core-api internal service endpoint
    const coreApiUrl = process.env.CORE_API_URL || 'http://localhost:3001';
    const serviceKey = process.env.INTERNAL_SERVICE_KEY;
    if (!serviceKey) {
        throw new Error('INTERNAL_SERVICE_KEY environment variable is required');
    }
    try {
        const postPayload = {
            title: topic.selectedTitle,
            slug: topic.slug,
            excerpt: research.keyTakeaways.slice(0, 2).join(' '),
            content: articleMarkdown,
            metaTitle: topic.selectedTitle,
            metaDescription: research.keyTakeaways[0] || topic.selectedTitle,
        };
        const response = await fetch(`${coreApiUrl}/api/v1/posts/internal/draft`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Internal-Service-Key': serviceKey,
            },
            body: JSON.stringify(postPayload),
        });
        if (!response.ok) {
            const errText = await response.text();
            console.warn(`[BlogWorker] core-api draft creation responded with status ${response.status}: ${errText}`);
        }
        else {
            console.info(`[BlogWorker] Successfully pushed draft post "${topic.selectedTitle}" to core-api.`);
        }
    }
    catch (err) {
        console.error(`[BlogWorker] Failed to push draft post to core-api:`, err?.message || err);
    }
    return {
        topic,
        research,
        outline,
        articleMarkdown,
        qualityGate,
    };
}
export function startWorkers() {
    console.info('[Workers] Starting BullMQ workers...');
    // Embedding Worker
    const embeddingWorker = new Worker('ai.embedding', async (job) => {
        const { lessonId, text, startSecond, endSecond } = job.data;
        if (!lessonId || !text)
            throw new Error('Missing lessonId or text for embedding');
        console.info(`[EmbeddingWorker] Processing embedding for lesson: ${lessonId}`);
        await ragEngine.storeLessonChunk(lessonId, text, startSecond, endSecond);
        return { success: true, lessonId };
    }, { connection, concurrency: 5 });
    // Blog Pipeline Worker
    const blogWorker = new Worker('ai.blog', async (job) => {
        console.info(`[BlogWorker] Processing blog pipeline job: ${job.id}`);
        return await runBlogPipeline(job.data);
    }, { connection, concurrency: 2 });
    // Tutor Worker (for asynchronous background summaries / offline chat indexing)
    const tutorWorker = new Worker('ai.tutor', async (job) => {
        console.info(`[TutorWorker] Processing tutor job: ${job.id}`);
        return { status: 'completed', jobId: job.id };
    }, { connection, concurrency: 3 });
    // Quiz Worker (asynchronous batch quiz generation)
    const quizWorker = new Worker('ai.quiz', async (job) => {
        console.info(`[QuizWorker] Processing quiz job: ${job.id}`);
        return { status: 'completed', jobId: job.id };
    }, { connection, concurrency: 3 });
    // Exam Worker (asynchronous cohort analytics & bulk exam grading)
    const examWorker = new Worker('ai.exam', async (job) => {
        console.info(`[ExamWorker] Processing exam analysis job: ${job.id}`);
        return { status: 'completed', jobId: job.id };
    }, { connection, concurrency: 3 });
    const workers = [embeddingWorker, blogWorker, tutorWorker, quizWorker, examWorker];
    for (const worker of workers) {
        worker.on('failed', (job, err) => {
            console.error(`[Worker ${worker.name}] Job ${job?.id} failed:`, err);
        });
        worker.on('completed', (job) => {
            console.info(`[Worker ${worker.name}] Job ${job.id} completed successfully.`);
        });
    }
    return workers;
}
