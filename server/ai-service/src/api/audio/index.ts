import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { extname } from 'node:path';

export interface TtsRequestBody {
  text: string;
  model?: string;
  voice?: string;
  language?: string;
  speed?: number;
  pitch?: number;
  format?: 'mp3' | 'wav' | 'opus';
}

export interface SttRequestBody {
  audioBase64?: string;
  file?: string;
  filename?: string;
  model?: string;
  language?: string;
  prompt?: string;
  temperature?: number;
}

const sttAudioTypes = new Map([
  ['.aac', 'audio/aac'],
  ['.flac', 'audio/flac'],
  ['.m4a', 'audio/m4a'],
  ['.mp3', 'audio/mpeg'],
  ['.mp4', 'audio/mp4'],
  ['.ogg', 'audio/ogg'],
  ['.wav', 'audio/wav'],
  ['.webm', 'audio/webm'],
]);

export const audioRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Config helpers from environment
  const getNineRouterUrl = () => process.env.NINEROUTER_URL || 'http://localhost:20128';
  const getNineRouterKey = () => process.env.NINEROUTER_KEY || '';

  const getTtsProvider = () => process.env.TTS_PROVIDER || '9router';
  const getTtsModel = () => process.env.TTS_MODEL || 'edge-tts/fa-IR-DilaraNeural';
  const getTtsUrl = () => {
    if (process.env.TTS_API_URL) return process.env.TTS_API_URL;
    return getTtsProvider() === '9router'
      ? `${getNineRouterUrl()}/v1/audio/speech`
      : `${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/audio/speech`;
  };
  const getTtsKey = () => {
    return (
      process.env.TTS_API_KEY ||
      (getTtsProvider() === '9router' ? getNineRouterKey() : process.env.OPENAI_API_KEY || '')
    );
  };

  const getSttProvider = () => process.env.STT_PROVIDER || '9router';
  const getSttModel = () => process.env.STT_MODEL || 'gemini/gemini-2.5-flash-lite';
  const getSttUrl = () => {
    if (process.env.STT_API_URL) return process.env.STT_API_URL;
    return getSttProvider() === '9router'
      ? `${getNineRouterUrl()}/v1/audio/transcriptions`
      : `${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/audio/transcriptions`;
  };
  const getSttKey = () => {
    return (
      process.env.STT_API_KEY ||
      (getSttProvider() === '9router' ? getNineRouterKey() : process.env.OPENAI_API_KEY || '')
    );
  };

  // POST /ai/v1/audio/tts - Text-To-Speech endpoint
  fastify.post('/tts', async (request, reply) => {
    const body = request.body as TtsRequestBody;
    if (!body?.text) {
      return reply.status(400).send({ error: 'Missing required field: text' });
    }

    const model = body.model || getTtsModel();
    const ttsUrl = getTtsUrl();
    const ttsKey = getTtsKey();

    try {
      const upstreamPayload: Record<string, any> = {
        model,
        input: body.text,
      };
      if (body.voice) upstreamPayload.voice = body.voice;
      if (body.speed) upstreamPayload.speed = body.speed;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (ttsKey) {
        headers['Authorization'] = `Bearer ${ttsKey}`;
      }

      const res = await fetch(ttsUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(upstreamPayload),
      });

      if (!res.ok) {
        const errorText = await res.text().catch(() => '');
        fastify.log.warn(`[TTS] Upstream error: status=${res.status} response=${errorText}`);
        return reply.status(res.status).send({
          error: 'TTS synthesis upstream failure',
          details: errorText,
        });
      }

      const arrayBuffer = await res.arrayBuffer();
      reply.header('Content-Type', res.headers.get('content-type') || 'audio/mpeg');
      return reply.send(Buffer.from(arrayBuffer));
    } catch (err: any) {
      fastify.log.error(`[TTS] Error forwarding request: ${err.message}`);
      return reply.status(502).send({ error: 'TTS service unreachable', message: err.message });
    }
  });

  // POST /ai/v1/audio/stt - Speech-To-Text endpoint
  fastify.post('/stt', async (request, reply) => {
    const sttUrl = getSttUrl();
    const sttKey = getSttKey();
    const body = request.body as SttRequestBody | undefined;
    const encoded = body?.audioBase64 || body?.file;
    if (typeof encoded !== 'string' || !encoded.trim()) {
      return reply.status(400).send({ error: 'Missing audio data' });
    }

    const model = body?.model || getSttModel();
    const language = body?.language || 'fa';
    const extension = typeof body?.filename === 'string' ? extname(body.filename).toLowerCase() : '.m4a';
    const audioType = sttAudioTypes.get(extension);
    if (!audioType) {
      return reply.status(415).send({ error: 'Unsupported audio format' });
    }

    const buffer = Buffer.from(encoded.replace(/^data:audio\/[\w.+-]+;base64,/i, ''), 'base64');
    if (buffer.length === 0) {
      return reply.status(400).send({ error: 'Invalid audio data' });
    }

    try {
      const formData = new FormData();
      formData.append('file', new Blob([buffer], { type: audioType }), `voice${extension}`);
      formData.append('model', model);
      formData.append('language', language);
      formData.append('response_format', 'json');
      if (body?.prompt) formData.append('prompt', body.prompt);
      if (body?.temperature != null) formData.append('temperature', String(body.temperature));

      const upstreamRes = await fetch(sttUrl, {
        method: 'POST',
        headers: sttKey ? { Authorization: `Bearer ${sttKey}` } : {},
        body: formData,
      });

      if (!upstreamRes.ok) {
        fastify.log.warn({ status: upstreamRes.status }, '[STT] Upstream transcription failed');
        return reply.status(upstreamRes.status).send({ error: 'STT transcription upstream failure' });
      }

      const data = (await upstreamRes.json()) as { text?: string; transcript?: string };
      const text = data.text || data.transcript || '';
      return reply.send({ text, transcript: text, model, language });
    } catch (err: any) {
      fastify.log.error(`[STT] Error forwarding request: ${err.message}`);
      return reply.status(502).send({ error: 'STT service unreachable', message: err.message });
    }
  });
};
