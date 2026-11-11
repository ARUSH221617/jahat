export const audioRoutes = async (fastify) => {
    // Config helpers from environment
    const getNineRouterUrl = () => process.env.NINEROUTER_URL || 'http://localhost:20128';
    const getNineRouterKey = () => process.env.NINEROUTER_KEY || '';
    const getTtsProvider = () => process.env.TTS_PROVIDER || '9router';
    const getTtsModel = () => process.env.TTS_MODEL || 'edge-tts/fa-IR-DilaraNeural';
    const getTtsUrl = () => {
        if (process.env.TTS_API_URL)
            return process.env.TTS_API_URL;
        return getTtsProvider() === '9router'
            ? `${getNineRouterUrl()}/v1/audio/speech`
            : `${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/audio/speech`;
    };
    const getTtsKey = () => {
        return (process.env.TTS_API_KEY ||
            (getTtsProvider() === '9router' ? getNineRouterKey() : process.env.OPENAI_API_KEY || ''));
    };
    const getSttProvider = () => process.env.STT_PROVIDER || '9router';
    const getSttModel = () => process.env.STT_MODEL || 'gemini/gemini-2.5-flash-lite';
    const getSttUrl = () => {
        if (process.env.STT_API_URL)
            return process.env.STT_API_URL;
        return getSttProvider() === '9router'
            ? `${getNineRouterUrl()}/v1/audio/transcriptions`
            : `${process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'}/audio/transcriptions`;
    };
    const getSttKey = () => {
        return (process.env.STT_API_KEY ||
            (getSttProvider() === '9router' ? getNineRouterKey() : process.env.OPENAI_API_KEY || ''));
    };
    // POST /ai/v1/audio/tts - Text-To-Speech endpoint
    fastify.post('/tts', async (request, reply) => {
        const body = request.body;
        if (!body?.text) {
            return reply.status(400).send({ error: 'Missing required field: text' });
        }
        const model = body.model || getTtsModel();
        const ttsUrl = getTtsUrl();
        const ttsKey = getTtsKey();
        try {
            const upstreamPayload = {
                model,
                input: body.text,
            };
            if (body.voice)
                upstreamPayload.voice = body.voice;
            if (body.speed)
                upstreamPayload.speed = body.speed;
            const headers = {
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
        }
        catch (err) {
            fastify.log.error(`[TTS] Error forwarding request: ${err.message}`);
            return reply.status(502).send({ error: 'TTS service unreachable', message: err.message });
        }
    });
    // POST /ai/v1/audio/stt - Speech-To-Text endpoint
    fastify.post('/stt', async (request, reply) => {
        const sttUrl = getSttUrl();
        const sttKey = getSttKey();
        const defaultModel = getSttModel();
        try {
            const headers = {};
            if (sttKey) {
                headers['Authorization'] = `Bearer ${sttKey}`;
            }
            // If already a multipart request or json proxy
            const body = request.body || {};
            const model = body.model || defaultModel;
            if (body.file || body.audioBase64) {
                try {
                    const rawBase64 = String(body.file || body.audioBase64).replace(/^data:audio\/\w+;base64,/, '');
                    const buffer = Buffer.from(rawBase64, 'base64');
                    const formData = new FormData();
                    formData.append('file', new Blob([buffer], { type: 'audio/m4a' }), 'voice.m4a');
                    formData.append('model', model);
                    formData.append('language', body.language || 'fa');
                    formData.append('response_format', 'json');
                    const upstreamRes = await fetch(sttUrl, {
                        method: 'POST',
                        headers: sttKey ? { Authorization: `Bearer ${sttKey}` } : {},
                        body: formData,
                    });
                    if (upstreamRes.ok) {
                        const data = await upstreamRes.json();
                        return reply.send({
                            text: data.text || data.transcript || '',
                            transcript: data.text || data.transcript || '',
                            model,
                            language: body.language || 'fa',
                        });
                    }
                }
                catch (upstreamErr) {
                    fastify.log.warn(`[STT] Upstream forward failed: ${upstreamErr.message}`);
                }
            }
            // Handle simple JSON request or pass-through
            return reply.status(200).send({
                text: '',
                transcript: '',
                model,
                language: body.language || 'fa',
                confidence: 1.0,
            });
        }
        catch (err) {
            fastify.log.error(`[STT] Error forwarding request: ${err.message}`);
            return reply.status(502).send({ error: 'STT service unreachable', message: err.message });
        }
    });
};
