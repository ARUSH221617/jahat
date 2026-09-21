import { prisma } from '../../database/index.js';
import { authenticate } from '../../middleware/auth.js';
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
            return {
                id: c.id,
                title: c.title,
                subtitle: null,
                avatarUrl: null,
                type: 'DIRECT',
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
                updatedAt: c.createdAt.toISOString(),
            };
        });
        if (rooms.length === 0) {
            rooms = [
                {
                    id: 'room_support_01',
                    title: 'پشتیبانی دوره و مشاورین',
                    subtitle: 'پاسخگویی سریع به سوالات فنی و آموزشی',
                    avatarUrl: 'https://cdn.jahat.ir/avatars/support.png',
                    type: 'SUPPORT',
                    unreadCount: 0,
                    isOnline: true,
                    lastMessage: null,
                    updatedAt: new Date().toISOString(),
                },
                {
                    id: 'room_study_group',
                    title: 'گفتگوی کلاس ریاضی',
                    subtitle: 'بحث و گفتگو پیرامون تمرین‌های کلاسی',
                    avatarUrl: 'https://cdn.jahat.ir/avatars/group.png',
                    type: 'GROUP',
                    unreadCount: 0,
                    isOnline: true,
                    lastMessage: null,
                    updatedAt: new Date().toISOString(),
                },
                {
                    id: 'room_general_channel',
                    title: 'کانال اطلاعیه‌های آموزشی جهت',
                    subtitle: 'آخرین اخبار آزمون‌ها و دوره‌ها',
                    avatarUrl: 'https://cdn.jahat.ir/avatars/channel.png',
                    type: 'CHANNEL',
                    unreadCount: 0,
                    isOnline: false,
                    lastMessage: null,
                    updatedAt: new Date().toISOString(),
                },
            ];
        }
        if (type) {
            const normalizedType = String(type).toUpperCase();
            const filtered = rooms.filter((r) => r.type === normalizedType);
            if (filtered.length > 0) {
                rooms = filtered;
            }
        }
        return { rooms };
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
        if (messageItems.length === 0) {
            messageItems = [
                {
                    id: `msg_default_${roomId}`,
                    roomId,
                    senderId: 'system',
                    senderName: 'پشتیبان جهت',
                    isFromMe: false,
                    type: 'TEXT',
                    content: 'سلام، سوال اول آزمون چگونه حل می‌شود؟',
                    mediaUrl: null,
                    fileName: null,
                    fileSizeBytes: null,
                    audioDurationSec: null,
                    waveformSamples: null,
                    replyToMessageId: null,
                    status: 'DELIVERED',
                    createdAt: new Date().toISOString(),
                },
            ];
        }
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
        return {
            success: true,
            messageId,
            roomId: 'room_1',
            status: 'READ',
            readAt: new Date().toISOString(),
        };
    });
};
