import path from 'node:path';
import fs from 'node:fs';
import { prisma } from '../../database/index.js';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.js';
function extractMessageContent(parts) {
    if (!parts)
        return '';
    if (typeof parts === 'string') {
        try {
            const parsed = JSON.parse(parts);
            return extractMessageContent(parsed);
        }
        catch {
            return parts;
        }
    }
    if (Array.isArray(parts)) {
        return parts
            .map((p) => {
            if (!p)
                return '';
            if (typeof p === 'string')
                return p;
            if (typeof p === 'object') {
                return p.text || p.content || p.message || '';
            }
            return String(p);
        })
            .filter((s) => s.length > 0)
            .join('\n')
            .trim();
    }
    if (typeof parts === 'object') {
        return parts.text || parts.content || parts.message || '';
    }
    return String(parts);
}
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
            where: {
                OR: [
                    { userId },
                    { visibility: 'public' },
                ],
            },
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
            const isPetOrAi = c.id.includes('ai') ||
                c.title.includes('جهت‌یار') ||
                c.title.includes('هد‌هد') ||
                c.title.includes('هوش') ||
                c.title.includes('صوتی') ||
                c.title.includes('AI') ||
                lastContext.mode === 'voice' ||
                lastContext.source === 'roadmap_pet' ||
                lastContext.type === 'AI';
            const roomType = (isPetOrAi ? 'DIRECT' : (lastContext.type || 'DIRECT')).toUpperCase();
            return {
                id: c.id,
                title: c.title,
                subtitle: lastContext.subtitle || (isPetOrAi ? 'مربی هوش مصنوعی ۲۴ ساعته' : null),
                avatarUrl: lastContext.avatarUrl || (isPetOrAi ? '/images/hero.png' : null),
                type: roomType,
                unreadCount: 0,
                isOnline: true,
                lastMessage: lastMsg
                    ? {
                        id: lastMsg.id,
                        roomId: c.id,
                        senderId: lastMsg.role === 'user' ? userId : 'system',
                        senderName: lastMsg.role === 'user'
                            ? request.authUser?.name || 'کاربر'
                            : isPetOrAi
                                ? 'جهت‌یار (دستیار هوشمند)'
                                : 'پشتیبان',
                        isFromMe: lastMsg.role === 'user',
                        type: 'TEXT',
                        content: extractMessageContent(lastMsg.parts),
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
        let messages = await prisma.message.findMany({
            where: {
                chatId: roomId,
                ...(before ? { createdAt: { lt: new Date(before) } } : {}),
            },
            orderBy: { createdAt: before ? 'desc' : 'asc' },
            take: Number(limit) || 50,
        });
        if (before) {
            messages.reverse();
        }
        const chat = await prisma.chat.findUnique({
            where: { id: roomId },
        });
        const isPetOrAi = chat &&
            (chat.id.includes('ai') ||
                chat.title.includes('جهت‌یار') ||
                chat.title.includes('هد‌هد') ||
                chat.title.includes('هوش') ||
                chat.title.includes('صوتی') ||
                chat.title.includes('AI') ||
                (chat.lastContext &&
                    (chat.lastContext.mode === 'voice' ||
                        chat.lastContext.source === 'roadmap_pet' ||
                        chat.lastContext.type === 'AI')));
        // Filter out any artificial placeholder messages that were previously auto-created
        messages = messages.filter((m) => {
            const c = extractMessageContent(m.parts);
            return !c.includes('سلام جهت‌یار! من برای یادگیری درس‌ها و حل تمرین‌ها نیاز به راهنمایی دارم.');
        });
        let messageItems = messages.map((m) => {
            const isFromMe = m.role === 'user';
            const content = extractMessageContent(m.parts);
            const att = Array.isArray(m.attachments) && m.attachments.length > 0
                ? m.attachments[0]
                : null;
            const msgType = (att?.type || (att?.url ? 'VOICE' : 'TEXT')).toUpperCase();
            const replyToMessageId = att?.replyToMessageId || null;
            const replyToMessageSnippet = att?.replyToMessageSnippet || null;
            return {
                id: m.id,
                roomId: m.chatId,
                senderId: isFromMe ? userId : 'system',
                senderName: isFromMe
                    ? request.authUser?.name || 'کاربر'
                    : isPetOrAi
                        ? 'جهت‌یار (دستیار هوشمند)'
                        : 'پشتیبان',
                senderAvatar: isFromMe ? request.authUser?.avatar || null : '/images/hero.png',
                isFromMe,
                type: msgType,
                content,
                mediaUrl: att?.url || null,
                fileName: att?.name || null,
                fileSizeBytes: att?.size || null,
                audioDurationSec: att?.duration || null,
                waveformSamples: att?.waveformSamples || null,
                replyToMessageId,
                replyToMessageSnippet,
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
    // Upload voice note or chat media attachment
    fastify.post('/upload', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Upload voice audio or chat media attachment',
        },
    }, async (request, reply) => {
        const userId = request.authUser.id;
        let buffer = null;
        let filename = `voice_${userId}_${Date.now()}.m4a`;
        const ALLOWED_AUDIO_EXTS = new Set(['.m4a', '.mp3', '.wav', '.aac', '.ogg']);
        // 1. Multipart stream
        if (request.isMultipart && request.isMultipart()) {
            try {
                const data = await request.file();
                if (data) {
                    buffer = await data.toBuffer();
                    if (data.filename) {
                        const rawExt = path.extname(data.filename).toLowerCase();
                        const ext = ALLOWED_AUDIO_EXTS.has(rawExt) ? rawExt : '.m4a';
                        filename = `voice_${userId}_${Date.now()}${ext}`;
                    }
                }
            }
            catch { }
        }
        // 2. Base64 or buffer in JSON body
        if (!buffer) {
            const body = request.body || {};
            const rawFile = body.file || body.audio || body.voice;
            if (Buffer.isBuffer(rawFile)) {
                buffer = rawFile;
            }
            else if (typeof rawFile === 'string') {
                if (rawFile.startsWith('data:audio/')) {
                    const matches = rawFile.match(/^data:audio\/([a-zA-Z0-9]+);base64,(.+)$/);
                    if (matches) {
                        const rawExt = `.${matches[1].toLowerCase()}`;
                        const ext = ALLOWED_AUDIO_EXTS.has(rawExt) ? rawExt : '.m4a';
                        filename = `voice_${userId}_${Date.now()}${ext}`;
                        buffer = Buffer.from(matches[2], 'base64');
                    }
                }
                else {
                    buffer = Buffer.from(rawFile, 'base64');
                }
            }
        }
        if (buffer) {
            const MAX_VOICE_SIZE = 25 * 1024 * 1024;
            if (buffer.length > MAX_VOICE_SIZE) {
                return reply.status(413).send({ error: 'Audio file too large (max 25MB)' });
            }
            const uploadDir = path.resolve(process.cwd(), 'uploads/audio');
            await fs.promises.mkdir(uploadDir, { recursive: true });
            const filePath = path.join(uploadDir, filename);
            await fs.promises.writeFile(filePath, buffer);
            const publicUrl = `/api/v1/audio/${filename}`;
            return reply.status(201).send({
                success: true,
                url: publicUrl,
                mediaUrl: publicUrl,
                filename,
                size: buffer.length,
            });
        }
        return reply.status(400).send({ error: 'No audio file provided' });
    });
    // Save completed dialogue turn (user message + assistant message)
    fastify.post('/rooms/:roomId/turn', {
        preHandler: [optionalAuthenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Save completed dialogue turn into chat session',
            params: {
                type: 'object',
                required: ['roomId'],
                properties: { roomId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { roomId } = request.params;
        const body = request.body || {};
        let userId = request.authUser?.id;
        if (!userId) {
            const defaultUser = await prisma.user.findFirst();
            userId = defaultUser?.id;
        }
        let chat = await prisma.chat.findUnique({ where: { id: roomId } });
        if (!chat && userId) {
            try {
                chat = await prisma.chat.create({
                    data: {
                        id: roomId,
                        title: body.title || 'گفتگوی صوتی با جهت‌یار',
                        userId,
                        visibility: 'private',
                        lastContext: body.metadata || { mode: 'voice', source: 'roadmap_pet', type: 'AI' },
                    },
                });
            }
            catch { }
        }
        const userText = body.userMessage || body.userText || body.content || '';
        const aiText = body.assistantMessage || body.assistantText || body.response || '';
        const mediaUrl = body.mediaUrl || body.audioUrl || null;
        const audioDurationSec = body.audioDurationSec || body.durationSec || null;
        const waveformSamples = body.waveformSamples || null;
        const fileSizeBytes = body.fileSizeBytes || body.fileSize || null;
        const fileName = body.fileName || (mediaUrl ? path.basename(mediaUrl) : null);
        const isVoice = body.type === 'VOICE' || !!mediaUrl || !!body.audioUrl;
        let userRecord = null;
        let aiRecord = null;
        if ((userText || mediaUrl) && chat) {
            try {
                userRecord = await prisma.message.create({
                    data: {
                        chatId: roomId,
                        role: 'user',
                        parts: [{ text: userText || 'پیام صوتی' }],
                        attachments: isVoice
                            ? [
                                {
                                    url: mediaUrl,
                                    name: fileName || 'voice_message.m4a',
                                    duration: Number(audioDurationSec) || 3,
                                    waveformSamples: Array.isArray(waveformSamples) ? waveformSamples : undefined,
                                    size: Number(fileSizeBytes) || undefined,
                                    type: 'VOICE',
                                },
                            ]
                            : undefined,
                    },
                });
            }
            catch { }
        }
        if (aiText && chat) {
            try {
                aiRecord = await prisma.message.create({
                    data: {
                        chatId: roomId,
                        role: 'assistant',
                        parts: [{ text: aiText }],
                    },
                });
            }
            catch { }
        }
        return reply.status(201).send({
            success: true,
            userMessage: userRecord,
            assistantMessage: aiRecord,
        });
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
        const replyToMessageSnippet = body.replyToMessageSnippet || body.replyToSnippet || null;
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
                        attachments: mediaUrl || fileName || audioDurationSec || replyToMessageId || replyToMessageSnippet
                            ? [
                                {
                                    url: mediaUrl,
                                    name: fileName,
                                    size: fileSizeBytes,
                                    duration: audioDurationSec,
                                    waveformSamples,
                                    type,
                                    replyToMessageId,
                                    replyToMessageSnippet,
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
        const isPetOrAi = chat &&
            (chat.id.includes('ai') ||
                chat.title.includes('جهت‌یار') ||
                chat.title.includes('هد‌هد') ||
                chat.title.includes('هوش') ||
                chat.title.includes('صوتی') ||
                chat.title.includes('AI') ||
                (chat.lastContext &&
                    (chat.lastContext.mode === 'voice' ||
                        chat.lastContext.source === 'roadmap_pet' ||
                        chat.lastContext.type === 'AI')));
        // Auto-reply from pet agent if chat is an AI/companion room
        if (isPetOrAi && content && chat) {
            let aiReplyText = '';
            const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:3002';
            try {
                const aiResponse = await fetch(`${aiServiceUrl}/ai/v1/chat/stream`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        messages: [{ role: 'user', content }],
                        stream: false,
                    }),
                });
                if (aiResponse.ok) {
                    const data = await aiResponse.json();
                    aiReplyText = data.text || data.message || data.response || '';
                }
            }
            catch { }
            if (!aiReplyText) {
                if (content.includes('ورد') || content.includes('word') || content.includes('Word')) {
                    aiReplyText = 'در نرم‌افزار مایکروسافت ورد، می‌توانید از زبانه Insert برای افزودن جدول و تصاویر و از تب Layout برای تنظیم حاشیه‌های صفحه استفاده کنید. کلید میانبر ذخیره سریع هم Ctrl + S است.';
                }
                else if (content.includes('اکسل') || content.includes('excel') || content.includes('Excel')) {
                    aiReplyText = 'برای فرمول‌نویسی در اکسل همیشه فرمول را با علامت = آغاز کنید. برای نمونه، فرمول =SUM(A1:A10) مجموع مقادیر و =AVERAGE(A1:A10) میانگین را محاسبه می‌کند.';
                }
                else if (content.includes('سلام') || content.includes('درود')) {
                    aiReplyText = 'سلام دوست من! آماده‌ام تا در حل تمرین‌ها، درک مفاهیم درس‌ها و پیشروی در نقشه راه همراهت باشم. چه سوالی داری؟';
                }
                else {
                    aiReplyText = `پیام شما در ارتباط با «${content}» ثبت شد. من به عنوان جهت‌یار، دستیار هوشمند شما در مؤسسه جهت در کنار شما هستم!`;
                }
            }
            if (aiReplyText) {
                try {
                    await prisma.message.create({
                        data: {
                            chatId: roomId,
                            role: 'assistant',
                            parts: [{ text: aiReplyText }],
                        },
                    });
                }
                catch { }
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
            replyToMessageSnippet,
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
    // Delete specific message
    fastify.delete('/rooms/:roomId/messages/:messageId', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Delete specific message in a chat room',
            params: {
                type: 'object',
                required: ['roomId', 'messageId'],
                properties: {
                    roomId: { type: 'string' },
                    messageId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { roomId, messageId } = request.params;
        const userId = request.authUser.id;
        const userRole = request.authUser?.role?.toUpperCase();
        const message = await prisma.message.findUnique({
            where: { id: messageId },
            include: { chat: true },
        });
        if (!message || message.chatId !== roomId) {
            return reply.status(404).send({ error: 'Message not found' });
        }
        if (userRole !== 'ADMIN' && message.chat.userId !== userId) {
            return reply.status(403).send({ error: 'Permission denied to delete this message' });
        }
        try {
            await prisma.message.delete({ where: { id: messageId } });
        }
        catch { }
        return { success: true, messageId };
    });
    // Clear all messages in a chat room
    fastify.delete('/rooms/:roomId/messages', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Clear all messages in a chat room',
            params: {
                type: 'object',
                required: ['roomId'],
                properties: { roomId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { roomId } = request.params;
        const userId = request.authUser.id;
        const userRole = request.authUser?.role?.toUpperCase();
        const chat = await prisma.chat.findUnique({ where: { id: roomId } });
        if (!chat) {
            return reply.status(404).send({ error: 'Chat room not found' });
        }
        if (userRole !== 'ADMIN' && chat.userId !== userId) {
            return reply.status(403).send({ error: 'Permission denied to clear this chat' });
        }
        try {
            await prisma.message.deleteMany({ where: { chatId: roomId } });
        }
        catch { }
        return { success: true, roomId };
    });
    // Delete chat room
    fastify.delete('/rooms/:roomId', {
        preHandler: [authenticate],
        schema: {
            tags: ['Chat'],
            summary: 'Delete a chat room',
            params: {
                type: 'object',
                required: ['roomId'],
                properties: { roomId: { type: 'string' } },
            },
        },
    }, async (request, reply) => {
        const { roomId } = request.params;
        const userId = request.authUser.id;
        const userRole = request.authUser?.role?.toUpperCase();
        const chat = await prisma.chat.findUnique({ where: { id: roomId } });
        if (!chat) {
            return reply.status(404).send({ error: 'Chat room not found' });
        }
        if (userRole !== 'ADMIN' && chat.userId !== userId) {
            return reply.status(403).send({ error: 'Permission denied to delete this chat room' });
        }
        try {
            await prisma.message.deleteMany({ where: { chatId: roomId } });
            await prisma.chat.delete({ where: { id: roomId } });
        }
        catch { }
        return { success: true, roomId };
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
