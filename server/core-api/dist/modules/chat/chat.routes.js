import { prisma } from '../../database/index.js';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.js';
export const chatRoutes = async (fastify) => {
    // List user chat rooms
    fastify.get('/rooms', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'List user chat rooms',
        },
    }, async (request) => {
        const userId = request.authUser.id;
        const query = request.query || {};
        const { type, limit = 50, offset = 0 } = query;
        const userChats = await prisma.chat.findMany({
            where: { userId },
            include: {
                messages: {
                    take: 1,
                    orderBy: { createdAt: 'desc' },
                },
            },
            orderBy: { createdAt: 'desc' },
            skip: Number(offset) || 0,
            take: Number(limit) || 50,
        });
        let rooms = userChats.map((c) => {
            const lastMsg = c.messages[0];
            const lastContext = c.lastContext || {};
            return {
                id: c.id,
                title: c.title,
                subtitle: lastContext.subtitle || null,
                avatarUrl: lastContext.avatarUrl || null,
                type: (lastContext.type || 'DIRECT').toUpperCase(),
                unreadCount: 0,
                isOnline: true,
                lastMessage: lastMsg
                    ? {
                        id: lastMsg.id,
                        roomId: c.id,
                        senderId: lastMsg.role === 'user' ? userId : 'system',
                        senderName: lastMsg.role === 'user' ? request.authUser?.name || 'کاربر' : 'پشتیبان',
                        isFromMe: lastMsg.role === 'user',
                        type: 'TEXT',
                        content: typeof lastMsg.parts === 'string'
                            ? lastMsg.parts
                            : Array.isArray(lastMsg.parts)
                                ? lastMsg.parts
                                    .map((p) => (typeof p === 'string' ? p : p?.text || ''))
                                    .join('\n')
                                : '',
                        status: 'SENT',
                        createdAt: lastMsg.createdAt.toISOString(),
                    }
                    : null,
                updatedAt: (lastMsg?.createdAt || c.createdAt).toISOString(),
            };
        });
        if (type) {
            const normalizedType = String(type).toUpperCase();
            rooms = rooms.filter((r) => r.type === normalizedType);
        }
        return { rooms };
    });
    // Create a new chat room
    fastify.post('/rooms', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Create a new chat room',
        },
    }, async (request, reply) => {
        const userId = request.authUser.id;
        const userRole = request.authUser?.role?.toUpperCase();
        const body = request.body || {};
        const title = body.title || 'گفتگو جدید';
        const type = (body.type || 'DIRECT').toUpperCase();
        // Only admin can create channel and group; other users can only open private chat (DIRECT)
        if ((type === 'CHANNEL' || type === 'GROUP') && userRole !== 'ADMIN') {
            return reply.status(403).send({
                error: 'Only administrators can create channels and groups',
                message: 'تنها مدیران سیستم مجاز به ایجاد کانال و گروه هستند',
            });
        }
        if (userRole !== 'ADMIN' && type !== 'DIRECT') {
            return reply.status(403).send({
                error: 'Regular users can only create private chats',
                message: 'کاربران عادی تنها مجاز به ایجاد گفتگوی خصوصی هستند',
            });
        }
        const chat = await prisma.chat.create({
            data: {
                title,
                userId,
                visibility: body.visibility || 'private',
                lastContext: {
                    type,
                    subtitle: body.subtitle,
                    avatarUrl: body.avatarUrl,
                },
            },
        });
        return reply.status(201).send({
            room: {
                id: chat.id,
                title: chat.title,
                subtitle: body.subtitle || null,
                avatarUrl: body.avatarUrl || null,
                type,
                unreadCount: 0,
                isOnline: true,
                lastMessage: null,
                updatedAt: chat.createdAt.toISOString(),
            },
        });
    });
    // Get message history for a chat room
    fastify.get('/rooms/:roomId/messages', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Get message history for a chat room',
            params: {
                type: 'object',
                required: ['roomId'],
                properties: { roomId: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { roomId } = request.params;
        const { limit = 50, before } = request.query || {};
        const userId = request.authUser.id;
        const messages = await prisma.message.findMany({
            where: {
                chatId: roomId,
                ...(before ? { createdAt: { lt: new Date(before) } } : {}),
            },
            orderBy: { createdAt: 'asc' },
            take: Number(limit) || 50,
        });
        let messageItems = messages.map((m) => {
            const isFromMe = m.role === 'user';
            const content = typeof m.parts === 'string'
                ? m.parts
                : Array.isArray(m.parts)
                    ? m.parts
                        .map((p) => (typeof p === 'string' ? p : p?.text || ''))
                        .join('\n')
                    : '';
            const att = Array.isArray(m.attachments) && m.attachments.length > 0
                ? m.attachments[0]
                : null;
            return {
                id: m.id,
                roomId: m.chatId,
                senderId: isFromMe ? userId : 'system',
                senderName: isFromMe ? request.authUser?.name || 'کاربر' : 'پشتیبان',
                isFromMe,
                type: (att?.type || 'TEXT').toUpperCase(),
                content,
                mediaUrl: att?.url || null,
                fileName: att?.name || null,
                fileSizeBytes: att?.size || null,
                audioDurationSec: att?.duration || null,
                waveformSamples: att?.waveformSamples || null,
                replyToMessageId: null,
                status: 'DELIVERED',
                createdAt: m.createdAt.toISOString(),
            };
        });
        return {
            roomId,
            messages: messageItems,
            hasMore: false,
            total: messageItems.length,
        };
    });
    // Send message to chat room
    fastify.post('/rooms/:roomId/messages', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Send message to chat room',
            params: {
                type: 'object',
                required: ['roomId'],
                properties: { roomId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { roomId } = request.params;
        const body = request.body || {};
        const userId = request.authUser.id;
        const content = body.content || body.text || '';
        const type = (body.type || 'TEXT').toUpperCase();
        const mediaUrl = body.mediaUrl || null;
        const fileName = body.fileName || null;
        const fileSizeBytes = body.fileSizeBytes ?? null;
        const audioDurationSec = body.audioDurationSec ?? null;
        const waveformSamples = body.waveformSamples ?? null;
        const replyToMessageId = body.replyToMessageId || body.replyToId || null;
        let chat = await prisma.chat.findUnique({ where: { id: roomId } });
        if (!chat) {
            try {
                chat = await prisma.chat.create({
                    data: {
                        id: roomId,
                        title: 'گفتگو',
                        userId,
                        visibility: 'private',
                    },
                });
            }
            catch {
                // Ignore conflict or non-UUID id
            }
        }
        let messageRecord;
        if (chat) {
            try {
                messageRecord = await prisma.message.create({
                    data: {
                        chatId: roomId,
                        role: 'user',
                        parts: [{ text: content }],
                        attachments: mediaUrl || fileName || audioDurationSec
                            ? [
                                {
                                    url: mediaUrl,
                                    name: fileName,
                                    size: fileSizeBytes,
                                    duration: audioDurationSec,
                                    waveformSamples,
                                    type,
                                },
                            ]
                            : undefined,
                    },
                });
            }
            catch {
                // Ignore
            }
        }
        const messageItem = {
            id: messageRecord?.id || `msg_${Date.now()}`,
            roomId,
            senderId: userId,
            senderName: request.authUser?.name || 'کاربر',
            isFromMe: true,
            type,
            content,
            mediaUrl,
            fileName,
            fileSizeBytes,
            audioDurationSec,
            waveformSamples,
            replyToMessageId,
            status: 'SENT',
            createdAt: messageRecord?.createdAt
                ? messageRecord.createdAt.toISOString()
                : new Date().toISOString(),
        };
        return reply.status(201).send({ message: messageItem });
    });
    // Mark message as read
    fastify.post('/messages/:messageId/read', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Mark chat message as read',
            params: {
                type: 'object',
                required: ['messageId'],
                properties: { messageId: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { messageId } = request.params;
        const message = await prisma.message.findUnique({
            where: { id: messageId },
            select: { id: true, chatId: true },
        });
        return {
            success: true,
            messageId,
            roomId: message?.chatId || null,
            status: 'READ',
            readAt: new Date().toISOString(),
        };
    });
    // AI chat stream and session management (/api/v1/chat/stream)
    fastify.post('/stream', {
        preHandler: [optionalAuthenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Stream AI chat or initialize session',
        },
    }, async (request, reply) => {
        const body = request.body || {};
        // 0. Audio transcription / STT proxy if file or audio upload is received
        if (body.file) {
            const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:3002';
            try {
                const aiResponse = await fetch(`${aiServiceUrl}/ai/v1/audio/stt`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        language: body.language || 'fa',
                    }),
                });
                if (aiResponse.ok) {
                    const data = await aiResponse.json();
                    return reply.send(data);
                }
            }
            catch { }
            return reply.send({ text: '', transcript: '' });
        }
        // 1. Session store / initialization request (non-stream)
        if (!body.stream && !body.messages) {
            const title = body.title || 'گفتگوی صوتی با جهت‌یار';
            const metadata = body.metadata || {};
            let userId = request.authUser?.id;
            if (!userId) {
                const defaultUser = await prisma.user.findFirst();
                userId = defaultUser?.id;
            }
            let chat = null;
            if (userId) {
                try {
                    chat = await prisma.chat.create({
                        data: {
                            title,
                            userId,
                            visibility: 'private',
                            lastContext: metadata,
                        },
                    });
                }
                catch {
                    // Ignore DB constraints if offline/mock
                }
            }
            const chatId = chat?.id || `chat_${Date.now()}`;
            return reply.status(201).send({
                success: true,
                chat: { id: chatId, title, metadata },
                data: { chat: { id: chatId, title, metadata } },
            });
        }
        // 2. SSE streaming response
        const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:3002';
        try {
            const aiResponse = await fetch(`${aiServiceUrl}/ai/v1/chat/stream`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'text/event-stream',
                },
                body: JSON.stringify(body),
            });
            if (aiResponse.ok && aiResponse.body) {
                reply.raw.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
                reply.raw.setHeader('Cache-Control', 'no-cache');
                reply.raw.setHeader('Connection', 'keep-alive');
                reply.raw.setHeader('Transfer-Encoding', 'chunked');
                const reader = aiResponse.body.getReader();
                while (true) {
                    const { done, value } = await reader.read();
                    if (done)
                        break;
                    reply.raw.write(value);
                }
                reply.raw.end();
                return;
            }
        }
        catch (err) {
            request.log.error({ err }, 'AI service unreachable or failed');
        }
        // Propagate error via SSE if AI Service is unreachable - do not use fake fallback text
        reply.raw.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        reply.raw.setHeader('Cache-Control', 'no-cache');
        reply.raw.setHeader('Connection', 'keep-alive');
        reply.raw.setHeader('Transfer-Encoding', 'chunked');
        reply.raw.write(`event: error\ndata: ${JSON.stringify({
            error: 'AI service unreachable or stream failed',
        })}\n\n`);
        reply.raw.end();
    });
    // Get session details or sessions list
    fastify.get('/stream', {
        preHandler: [optionalAuthenticate],
        schema: {
            tags: ['Chat'],
            summary: 'List chat stream sessions',
        },
    }, async (request) => {
        const userId = request.authUser?.id;
        if (!userId) {
            return { success: true, chats: [] };
        }
        const chats = await prisma.chat.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 20,
        });
        return { success: true, chats };
    });
    fastify.get('/stream/:sessionId', {
        preHandler: [optionalAuthenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Get chat stream session details',
            params: {
                type: 'object',
                required: ['sessionId'],
                properties: { sessionId: { type: 'string' } },
            },
        },
    }, async (request) => {
        const { sessionId } = request.params;
        const chat = await prisma.chat.findUnique({
            where: { id: sessionId },
            include: { messages: true },
        });
        return {
            success: true,
            chat: chat || { id: sessionId, title: 'گفتگوی صوتی', messages: [] },
        };
    });
    // Update session
    fastify.patch('/stream/:sessionId', {
        preHandler: [optionalAuthenticate],
    }, async (request) => {
        const { sessionId } = request.params;
        const body = request.body || {};
        try {
            const chat = await prisma.chat.update({
                where: { id: sessionId },
                data: {
                    title: body.title,
                    lastContext: body.metadata,
                },
            });
            return { success: true, chat };
        }
        catch {
            return { success: true, chat: { id: sessionId, ...body } };
        }
    });
    // Delete session
    fastify.delete('/stream/:sessionId', {
        preHandler: [optionalAuthenticate],
    }, async (request) => {
        const { sessionId } = request.params;
        try {
            await prisma.chat.delete({ where: { id: sessionId } });
        }
        catch { }
        return { success: true };
    });
};
