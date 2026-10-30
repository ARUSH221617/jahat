import { streamText } from 'ai';
import { modelProviderManager } from '../../providers/index.js';
import { ragEngine } from '../../rag/index.js';
function normalizeMessages(msgs) {
    return msgs
        .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => {
        if (typeof m.content === 'string') {
            return { role: m.role, content: m.content };
        }
        if (Array.isArray(m.content)) {
            const parts = [];
            for (const part of m.content) {
                if (!part)
                    continue;
                if (typeof part === 'string') {
                    parts.push({ type: 'text', text: part });
                }
                else if (part.type === 'text') {
                    parts.push({ type: 'text', text: part.text || '' });
                }
                else if (part.type === 'image_url') {
                    const url = part.image_url?.url || part.url;
                    if (url)
                        parts.push({ type: 'image', image: url });
                }
                else if (part.type === 'image') {
                    const img = part.image || part.url;
                    if (img)
                        parts.push({ type: 'image', image: img });
                }
                else if (part.type === 'input_audio') {
                    const audioData = part.input_audio?.data || part.data;
                    const format = (part.input_audio?.format || 'wav').toLowerCase();
                    const mediaType = format === 'mp3' ? 'audio/mp3' : 'audio/wav';
                    if (audioData) {
                        parts.push({ type: 'file', data: audioData, mediaType });
                    }
                }
                else if (part.type === 'file') {
                    if (part.data) {
                        const format = (part.format || '').toLowerCase();
                        const mediaType = part.mediaType ||
                            part.mimeType ||
                            (format === 'mp3' ? 'audio/mp3' : 'audio/wav');
                        parts.push({ type: 'file', data: part.data, mediaType });
                    }
                }
                else if (part.text) {
                    parts.push({ type: 'text', text: part.text });
                }
            }
            return { role: m.role, content: parts.length > 0 ? parts : '' };
        }
        return { role: m.role, content: String(m.content || '') };
    });
}
export const chatRoutes = async (fastify) => {
    fastify.post('/stream', async (request, reply) => {
        const { messages, courseId, lessonId, model: requestedModel, systemPrompt: customSystemPrompt } = request.body;
        if (!messages || !Array.isArray(messages)) {
            return reply.status(400).send({ error: 'Invalid messages format' });
        }
        const lastUserMessage = [...messages].reverse().find((m) => m.role === 'user')?.content;
        let userTextQuery = '';
        if (typeof lastUserMessage === 'string') {
            userTextQuery = lastUserMessage;
        }
        else if (Array.isArray(lastUserMessage)) {
            userTextQuery = lastUserMessage
                .map((p) => (typeof p === 'string' ? p : p?.text || ''))
                .filter(Boolean)
                .join(' ');
        }
        else if (lastUserMessage && typeof lastUserMessage === 'object') {
            userTextQuery = lastUserMessage.text || '';
        }
        // Retrieve contextual knowledge chunks via RAG
        let ragContext = '';
        if (userTextQuery.trim()) {
            try {
                const chunks = await ragEngine.search(userTextQuery, {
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
            catch (err) {
                request.log.warn({ err }, 'RAG search failed, continuing without RAG context');
            }
        }
        const defaultSystem = `You are JahatYar (جهت‌یار), the student's mini teacher and close friend (معلم کوچک و رفیق دانش‌آموز).
You are not just a roadmap helper, but an engaging, encouraging teacher-companion who explains concepts simply, fixes misunderstandings, and inspires learning.
Keep your answers very concise (1-2 clear, conversational Persian sentences) so they can be spoken via voice output.${ragContext}`;
        const existingSystemMessages = messages
            .filter((m) => m.role === 'system')
            .map((m) => (typeof m.content === 'string' ? m.content : ''))
            .filter(Boolean)
            .join('\n\n');
        const combinedSystemPrompt = [
            customSystemPrompt || defaultSystem,
            existingSystemMessages && existingSystemMessages !== customSystemPrompt ? existingSystemMessages : '',
        ]
            .filter(Boolean)
            .join('\n\n');
        const normalizedMessages = normalizeMessages(messages);
        const isSSE = request.headers.accept?.includes('text/event-stream') ||
            Boolean(request.body?.stream);
        try {
            let streamResult;
            try {
                const { result } = await modelProviderManager.executeWithFallback(async (model) => {
                    return streamText({
                        model,
                        system: combinedSystemPrompt,
                        messages: normalizedMessages,
                    });
                }, requestedModel);
                streamResult = result;
            }
            catch (multimodalErr) {
                // Fall back to text-only messages if audio/file parts were rejected
                request.log.warn({ err: multimodalErr }, 'Multimodal execution failed, retrying with text-only');
                const textOnlyMessages = normalizedMessages.map((m) => {
                    if (typeof m.content === 'string')
                        return m;
                    if (Array.isArray(m.content)) {
                        const text = m.content
                            .filter((p) => p.type === 'text')
                            .map((p) => p.text)
                            .join(' ');
                        return { role: m.role, content: text || '[Voice message received]' };
                    }
                    return m;
                });
                const { result } = await modelProviderManager.executeWithFallback(async (model) => {
                    return streamText({
                        model,
                        system: combinedSystemPrompt,
                        messages: textOnlyMessages,
                    });
                }, requestedModel);
                streamResult = result;
            }
            if (isSSE) {
                reply.raw.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
                reply.raw.setHeader('Transfer-Encoding', 'chunked');
                reply.raw.setHeader('Cache-Control', 'no-cache');
                reply.raw.setHeader('Connection', 'keep-alive');
                let fullText = '';
                try {
                    for await (const chunk of streamResult.textStream) {
                        fullText += chunk;
                        reply.raw.write(`event: chunk\ndata: ${JSON.stringify({ text: chunk, content: chunk, delta: chunk })}\n\n`);
                    }
                }
                catch (streamErr) {
                    request.log.warn({ err: streamErr }, 'Primary stream iteration failed, trying text fallback');
                    if (!fullText) {
                        try {
                            const textOnlyMessages = normalizedMessages.map((m) => {
                                if (typeof m.content === 'string')
                                    return m;
                                if (Array.isArray(m.content)) {
                                    const text = m.content
                                        .filter((p) => p.type === 'text')
                                        .map((p) => p.text)
                                        .join(' ');
                                    return { role: m.role, content: text || 'پیام صوتی دریافت شد.' };
                                }
                                return m;
                            });
                            const { result: fallbackResult } = await modelProviderManager.executeWithFallback(async (model) => {
                                return streamText({
                                    model,
                                    system: combinedSystemPrompt,
                                    messages: textOnlyMessages,
                                });
                            }, requestedModel);
                            for await (const chunk of fallbackResult.textStream) {
                                fullText += chunk;
                                reply.raw.write(`event: chunk\ndata: ${JSON.stringify({ text: chunk, content: chunk, delta: chunk })}\n\n`);
                            }
                        }
                        catch (fallbackErr) {
                            request.log.error({ err: fallbackErr }, 'Fallback stream also failed');
                        }
                    }
                }
                if (!fullText.trim()) {
                    throw new Error('Model produced empty output');
                }
                // Trigger TTS tool call for voice agent responses
                reply.raw.write(`event: tool_call\ndata: ${JSON.stringify({
                    toolName: 'generate_and_play_tts',
                    input: fullText,
                })}\n\n`);
                reply.raw.write(`event: done\ndata: ${JSON.stringify({
                    text: fullText,
                    response: fullText,
                    finishReason: 'stop',
                })}\n\n`);
                reply.raw.end();
            }
            else if (request.headers.accept?.includes('application/json') ||
                request.body?.stream === false) {
                let fullText = '';
                for await (const chunk of streamResult.textStream) {
                    fullText += chunk;
                }
                return reply.status(200).send({
                    text: fullText,
                    message: fullText,
                    response: fullText,
                });
            }
            else {
                reply.raw.setHeader('Content-Type', 'text/plain; charset=utf-8');
                reply.raw.setHeader('Transfer-Encoding', 'chunked');
                reply.raw.setHeader('Cache-Control', 'no-cache');
                reply.raw.setHeader('Connection', 'keep-alive');
                for await (const chunk of streamResult.textStream) {
                    reply.raw.write(chunk);
                }
                reply.raw.end();
            }
        }
        catch (err) {
            request.log.error(err);
            if (isSSE) {
                if (!reply.raw.headersSent) {
                    reply.raw.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
                    reply.raw.setHeader('Cache-Control', 'no-cache');
                    reply.raw.setHeader('Connection', 'keep-alive');
                }
                reply.raw.write(`event: error\ndata: ${JSON.stringify({ error: err?.message || 'AI generation failed' })}\n\n`);
                reply.raw.end();
                return;
            }
            if (!reply.raw.headersSent) {
                return reply.status(500).send({ error: 'AI generation failed', details: err.message });
            }
            reply.raw.end();
        }
    });
};
