import path from 'node:path';
import fs from 'node:fs';
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { Prisma } from '@prisma/client';
import { prisma } from '../../database/index.js';
import { authenticate, optionalAuthenticate } from '../../middleware/auth.js';

function canAccessRoom(chat: { userId: string; visibility: string; lastContext: unknown }, userId: string) {
  const context = chat.lastContext as {
    targetUserId?: unknown;
    isDeleted?: unknown;
    hiddenFor?: unknown;
  } | null;
  return chat.visibility !== 'deleted' && !context?.isDeleted &&
    !(Array.isArray(context?.hiddenFor) && context.hiddenFor.includes(userId)) &&
    (chat.userId === userId || chat.visibility === 'public' || context?.targetUserId === userId);
}

function isAiRoom(chat: { id: string; title: string; lastContext: unknown }) {
  const context = chat.lastContext as { mode?: string; source?: string; type?: string } | null;
  return chat.id.includes('ai') || /جهت‌یار|هد‌هد|هوش|صوتی|AI/.test(chat.title) ||
    context?.mode === 'voice' || context?.source === 'roadmap_pet' || context?.type === 'AI';
}

async function unreadMessages(userId: string, roomIds: string[]) {
  if (!roomIds.length) return new Map<string, number>();
  const counts = await prisma.$queryRaw<Array<{ chatId: string; count: number }>>(Prisma.sql`
    SELECT m."chatId", count(*)::integer AS count
    FROM "Message" m
    JOIN "Chat" c ON c.id = m."chatId"
    LEFT JOIN "ChatReadState" r ON r."chatId" = c.id AND r."userId" = ${userId}
    WHERE m."chatId" IN (${Prisma.join(roomIds)})
      AND COALESCE(
        m.attachments->0->>'senderId',
        CASE WHEN m.role = 'user' THEN c."userId" ELSE NULL END
      ) IS DISTINCT FROM ${userId}
      AND (
        r."readThrough" IS NULL OR
        (m."createdAt", m.id) > (r."readThrough", r."messageId")
      )
    GROUP BY m."chatId"
  `);
  return new Map(counts.map(({ chatId, count }) => [chatId, count]));
}

function extractMessageContent(parts: any): string {
  if (!parts) return '';
  if (typeof parts === 'string') {
    try {
      const parsed = JSON.parse(parts);
      return extractMessageContent(parsed);
    } catch {
      return parts;
    }
  }
  if (Array.isArray(parts)) {
    return parts
      .map((p) => {
        if (!p) return '';
        if (typeof p === 'string') return p;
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

function normalizePhoneNumber(raw: string): string | null {
  if (!raw) return null;
  let phone = String(raw);
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  for (let i = 0; i < 10; i++) {
    phone = phone
      .replace(new RegExp(persianDigits[i], 'g'), String(i))
      .replace(new RegExp(arabicDigits[i], 'g'), String(i));
  }
  phone = phone.replace(/[^\d]/g, '');
  if (phone.startsWith('0098')) {
    phone = phone.substring(4);
  } else if (phone.startsWith('98')) {
    phone = phone.substring(2);
  }
  while (phone.startsWith('0')) {
    phone = phone.substring(1);
  }
  if (phone.length === 10 && phone.startsWith('9')) {
    phone = '0' + phone;
  }
  if (!/^09\d{9}$/.test(phone)) {
    return null;
  }
  return phone;
}

export const chatRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Lookup user by phone number for direct chat
  fastify.get(
    '/users/lookup',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Lookup user by phone number for direct chat',
      },
    },
    async (request, reply) => {
      const query = (request.query as any) || {};
      const rawPhone = (query.phone || query.mobile || '').trim();
      const phone = normalizePhoneNumber(rawPhone);
      if (!phone) {
        return reply.status(400).send({
          error: 'Invalid phone number format',
          message: 'شماره تلفن وارد شده نامعتبر است (الگوی صحیح: ۰۹۱۲۳۴۵۶۷۸۹)',
        });
      }

      const user = await prisma.user.findFirst({
        where: { mobile: phone },
        select: {
          id: true,
          name: true,
          mobile: true,
          avatar: true,
        },
      });

      if (!user) {
        return reply.status(404).send({
          error: 'User not found',
          message: 'کاربری با این شماره تلفن در سامانه یافت نشد',
        });
      }

      if (user.id === request.authUser!.id) {
        return reply.status(400).send({
          error: 'Self lookup not allowed',
          message: 'نمی‌توانید با شماره خود گفتگو آغاز کنید',
        });
      }

      return {
        user: {
          id: user.id,
          name: user.name || 'کاربر جهت',
          mobile: user.mobile,
          avatarUrl: user.avatar || null,
        },
      };
    }
  );

  // Sync device contacts: check which mobile numbers are registered in the app
  // and save only registered contacts for the user using mobile as main identifier
  fastify.post(
    '/contacts/sync',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Check device contacts against registered users and save registered contacts',
        body: {
          type: 'object',
          properties: {
            contacts: {
              type: 'array',
              maxItems: 100,
              items: {
                oneOf: [
                  { type: 'string', maxLength: 32 },
                  {
                    type: 'object',
                    properties: {
                      mobile: { type: 'string', maxLength: 32 },
                      phone: { type: 'string', maxLength: 32 },
                      name: { type: 'string', maxLength: 100 },
                      deviceName: { type: 'string', maxLength: 100 },
                    },
                  },
                ],
              },
            },
          },
        },
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const body = (request.body as any) || {};
      const rawList = Array.isArray(body.contacts) ? body.contacts.slice(0, 100) : [];

      const deviceNameByMobile = new Map<string, string>();
      for (const item of rawList) {
        if (typeof item === 'string') {
          const norm = normalizePhoneNumber(item);
          if (norm && !deviceNameByMobile.has(norm)) {
            deviceNameByMobile.set(norm, '');
          }
        } else if (item && typeof item === 'object') {
          const norm = normalizePhoneNumber(item.mobile || item.phone || '');
          if (norm) {
            const devName = String(item.name || item.deviceName || '').trim();
            if (!deviceNameByMobile.has(norm) || devName.length > 0) {
              deviceNameByMobile.set(norm, devName);
            }
          }
        }
      }

      const mobiles = Array.from(deviceNameByMobile.keys());
      const registeredUsers =
        mobiles.length > 0
          ? await prisma.user.findMany({
              where: {
                mobile: { in: mobiles },
                NOT: { id: userId },
              },
              select: {
                id: true,
                name: true,
                mobile: true,
                avatar: true,
              },
            })
          : [];

      const settingKey = `user_contacts:${userId}`;
      let savedMap: Record<string, any> = {};
      try {
        const existingSetting = await prisma.setting.findUnique({
          where: { key: settingKey },
        });
        if (existingSetting?.value) {
          const parsed = JSON.parse(existingSetting.value);
          if (parsed && typeof parsed === 'object') {
            savedMap = parsed;
          }
        }
      } catch {}

      const nowIso = new Date().toISOString();
      for (const u of registeredUsers) {
        const devName = deviceNameByMobile.get(u.mobile) || '';
        savedMap[u.mobile] = {
          mobile: u.mobile,
          userId: u.id,
          name: u.name || devName || 'کاربر جهت',
          deviceName: devName || null,
          avatarUrl: u.avatar || null,
          isRegistered: true,
          updatedAt: nowIso,
        };
      }

      try {
        await prisma.setting.upsert({
          where: { key: settingKey },
          update: { value: JSON.stringify(savedMap) },
          create: { key: settingKey, value: JSON.stringify(savedMap) },
        });
      } catch {}

      const contacts = Object.values(savedMap);
      return { contacts };
    }
  );

  // Get saved registered contacts for the authenticated user
  fastify.get(
    '/contacts',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Get saved registered contacts of user',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const settingKey = `user_contacts:${userId}`;
      let savedMap: Record<string, any> = {};
      try {
        const existingSetting = await prisma.setting.findUnique({
          where: { key: settingKey },
        });
        if (existingSetting?.value) {
          const parsed = JSON.parse(existingSetting.value);
          if (parsed && typeof parsed === 'object') {
            savedMap = parsed;
          }
        }
      } catch {}

      const mobiles = Object.keys(savedMap);
      if (mobiles.length === 0) {
        return { contacts: [] };
      }

      try {
        const freshUsers = await prisma.user.findMany({
          where: { mobile: { in: mobiles } },
          select: { id: true, name: true, mobile: true, avatar: true },
        });
        const freshUserByMobile = new Map(freshUsers.map((u) => [u.mobile, u]));
        for (const mobile of mobiles) {
          const fresh = freshUserByMobile.get(mobile);
          if (fresh) {
            savedMap[mobile] = {
              ...savedMap[mobile],
              mobile: fresh.mobile,
              userId: fresh.id,
              name: fresh.name || savedMap[mobile].name || 'کاربر جهت',
              avatarUrl: fresh.avatar || savedMap[mobile].avatarUrl || null,
              isRegistered: true,
            };
          } else {
            savedMap[mobile] = {
              ...savedMap[mobile],
              isRegistered: false,
            };
          }
        }
      } catch {}

      return { contacts: Object.values(savedMap) };
    }
  );

  // Delete saved registered contacts for the authenticated user
  fastify.delete(
    '/contacts',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Clear saved registered contacts of user',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const settingKey = `user_contacts:${userId}`;
      try {
        await prisma.setting.delete({
          where: { key: settingKey },
        });
      } catch {}
      return { success: true };
    }
  );


  // List user chat rooms
  fastify.get(
    '/rooms',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'List user chat rooms',
      },
    },
    async (request) => {
      const userId = request.authUser!.id;
      const query = (request.query as any) || {};
      const { type, limit = 50, offset = 0 } = query;

      const userChats = await prisma.chat.findMany({
        where: {
          NOT: {
            visibility: 'deleted',
          },
          OR: [
            { userId },
            { visibility: 'public' },
            {
              lastContext: {
                path: ['targetUserId'],
                equals: userId,
              },
            },
          ],
        },
        include: {
          _count: { select: { streams: true } },
          messages: {
            take: 1,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: Number(offset) || 0,
        take: Number(limit) || 50,
      });

      const visibleChats = userChats.filter((chat) => canAccessRoom(chat, userId));
      const unread = await unreadMessages(userId, visibleChats.map(({ id }) => id));
      let rooms = visibleChats
        .map((c) => {
          const lastMsg = c.messages[0];
          const lastContext = (c.lastContext as any) || {};
          const isPetOrAi = isAiRoom(c) || c._count.streams > 0;

          const roomType = (isPetOrAi ? 'DIRECT' : (lastContext.type || 'DIRECT')).toUpperCase();
          const isPrivateChat = roomType === 'DIRECT' && !isPetOrAi;
          const isOnline = isPrivateChat ? Boolean(lastContext.isTargetOnline ?? false) : false;

          let roomTitle = c.title;
          let roomAvatar = lastContext.avatarUrl || (isPetOrAi ? '/images/hero.png' : null);
          let roomSubtitle = lastContext.subtitle || (isPetOrAi ? 'مربی هوش مصنوعی ۲۴ ساعته' : null);

          // If current user is the target of a direct chat, adjust title to creator's info
          if (isPrivateChat && lastContext.targetUserId === userId && c.userId !== userId) {
            if (lastContext.creatorName) {
              roomTitle = `گفتگو با ${lastContext.creatorName}`;
            }
          }

          const lastMsgAtt =
            Array.isArray(lastMsg?.attachments) && lastMsg.attachments.length > 0
              ? (lastMsg.attachments[0] as any)
              : null;
          const lastMsgSenderId =
            lastMsgAtt?.senderId || (lastMsg?.role === 'user' ? c.userId : 'system');
          const isFromMe = lastMsg ? lastMsgSenderId === userId : false;

          let senderDisplayName = 'کاربر';
          if (isFromMe) {
            senderDisplayName = request.authUser?.name || 'کاربر';
          } else if (lastMsgAtt?.senderName) {
            senderDisplayName = lastMsgAtt.senderName;
          } else if (isPetOrAi) {
            senderDisplayName = 'جهت‌یار (دستیار هوشمند)';
          } else if (isPrivateChat) {
            if (c.userId === userId && lastContext.targetName) {
              senderDisplayName = lastContext.targetName;
            } else if (lastContext.creatorName) {
              senderDisplayName = lastContext.creatorName;
            }
          }

          return {
            id: c.id,
            title: roomTitle,
            subtitle: roomSubtitle,
            avatarUrl: roomAvatar,
            type: roomType,
            isAi: isPetOrAi,
            canWrite: !isPetOrAi && (
              roomType !== 'CHANNEL' || c.userId === userId || request.authUser?.role === 'ADMIN'
            ),
            unreadCount: unread.get(c.id) ?? 0,
            isOnline,
            lastMessage: lastMsg
              ? {
                  id: lastMsg.id,
                  roomId: c.id,
                  senderId: lastMsgSenderId,
                  senderName: senderDisplayName,
                  isFromMe,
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

      // Sort with recent message descending
      rooms.sort((a, b) => {
        const timeA = new Date(a.lastMessage?.createdAt || a.updatedAt).getTime();
        const timeB = new Date(b.lastMessage?.createdAt || b.updatedAt).getTime();
        return timeB - timeA;
      });

      return { rooms };
    }
  );

  // Create a new chat room
  fastify.post(
    '/rooms',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Create a new chat room',
      },
    },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const userRole = request.authUser?.role?.toUpperCase();
      const body = (request.body as any) || {};
      const type = (body.type || 'DIRECT').toUpperCase();
      const rawTitle = (body.title || '').trim();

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

      let targetUser = null;
      if (type === 'DIRECT') {
        if (body.targetUserId) {
          targetUser = await prisma.user.findUnique({
            where: { id: body.targetUserId },
            select: { id: true, name: true, mobile: true, avatar: true },
          });
        } else if (body.targetMobile) {
          const phone = normalizePhoneNumber(String(body.targetMobile));
          if (phone) {
            targetUser = await prisma.user.findFirst({
              where: { mobile: phone },
              select: { id: true, name: true, mobile: true, avatar: true },
            });
          }
        }

        if ((body.targetUserId || body.targetMobile) && !targetUser) {
          return reply.status(404).send({
            error: 'Target user not found',
            message: 'کاربر مورد نظر در سامانه یافت نشد',
          });
        }

        if (targetUser && targetUser.id === userId) {
          return reply.status(400).send({
            error: 'Cannot start chat with yourself',
            message: 'امکان شروع گفتگوی خصوصی با خودتان وجود ندارد',
          });
        }

        // Return existing direct chat if already created
        if (targetUser) {
          const existingChat = await prisma.chat.findFirst({
            where: {
              visibility: { not: 'deleted' },
              OR: [
                {
                  userId,
                  lastContext: { path: ['targetUserId'], equals: targetUser.id },
                },
                {
                  userId: targetUser.id,
                  lastContext: { path: ['targetUserId'], equals: userId },
                },
              ],
            },
            include: {
              messages: { take: 1, orderBy: { createdAt: 'desc' } },
            },
          });

          if (existingChat) {
            const lastCtx = (existingChat.lastContext as any) || {};

            // If chat was previously hidden by this user, unhide it
            if (Array.isArray(lastCtx.hiddenFor) && lastCtx.hiddenFor.includes(userId)) {
              const updatedHidden = lastCtx.hiddenFor.filter((id: string) => id !== userId);
              await prisma.chat.update({
                where: { id: existingChat.id },
                data: {
                  lastContext: {
                    ...lastCtx,
                    hiddenFor: updatedHidden,
                  },
                },
              });
            }

            const isCreator = existingChat.userId === userId;
            const displayTitle = !isCreator && lastCtx.creatorName
              ? `گفتگو با ${lastCtx.creatorName}`
              : existingChat.title;

            const lastMsg = existingChat.messages[0];
            const lastMsgAtt = Array.isArray(lastMsg?.attachments) && lastMsg.attachments.length > 0
              ? (lastMsg.attachments[0] as any)
              : null;
            const lastMsgSenderId = lastMsgAtt?.senderId || (lastMsg?.role === 'user' ? existingChat.userId : 'system');
            const isFromMe = lastMsg ? (lastMsgSenderId === userId) : false;

            return reply.status(200).send({
              room: {
                id: existingChat.id,
                title: displayTitle,
                subtitle: lastCtx.subtitle || targetUser.mobile,
                avatarUrl: lastCtx.avatarUrl || targetUser.avatar,
                type: 'DIRECT',
                unreadCount: 0,
                isOnline: Boolean(lastCtx.isTargetOnline ?? false),
                lastMessage: lastMsg
                  ? {
                      id: lastMsg.id,
                      roomId: existingChat.id,
                      senderId: lastMsgSenderId,
                      senderName: isFromMe ? (request.authUser?.name || 'کاربر') : (lastMsgAtt?.senderName || 'مخاطب'),
                      isFromMe,
                      type: 'TEXT',
                      content: extractMessageContent(lastMsg.parts),
                      status: 'SENT',
                      createdAt: lastMsg.createdAt.toISOString(),
                    }
                  : null,
                updatedAt: (lastMsg?.createdAt || existingChat.createdAt).toISOString(),
              },
            });
          }
        }
      }

      const effectiveTitle = rawTitle.length > 0
        ? rawTitle
        : (targetUser?.name
            ? `گفتگو با ${targetUser.name}`
            : (targetUser?.mobile ? `گفتگو با ${targetUser.mobile}` : 'گفتگوی خصوصی'));

      const effectiveSubtitle = body.subtitle || targetUser?.mobile || null;
      const effectiveAvatar = body.avatarUrl || targetUser?.avatar || null;

      const chat = await prisma.chat.create({
        data: {
          title: effectiveTitle,
          userId,
          visibility: body.visibility || 'private',
          lastContext: {
            type,
            subtitle: effectiveSubtitle,
            avatarUrl: effectiveAvatar,
            targetUserId: targetUser?.id,
            targetMobile: targetUser?.mobile,
            targetName: targetUser?.name,
            creatorName: request.authUser?.name || 'کاربر',
            isTargetOnline: false,
          },
        },
      });

      return reply.status(201).send({
        room: {
          id: chat.id,
          title: chat.title,
          subtitle: effectiveSubtitle,
          avatarUrl: effectiveAvatar,
          type,
          unreadCount: 0,
          isOnline: false,
          lastMessage: null,
          updatedAt: chat.createdAt.toISOString(),
        },
      });
    }
  );

  // Get message history for a chat room
  fastify.get(
    '/rooms/:roomId/messages',
    {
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
    },
    async (request, reply) => {
      const { roomId } = request.params as { roomId: string };
      const { limit, before, beforeId, after, afterId } = request.query as {
        limit?: string; before?: string; beforeId?: string; after?: string; afterId?: string;
      };
      const userId = request.authUser!.id;

      const chat = await prisma.chat.findUnique({ where: { id: roomId } });
      if (!chat || !canAccessRoom(chat, userId)) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });

      const pageSize = Math.min(100, Math.max(1, Number.parseInt(limit || '50', 10) || 50));
      const boundary = before || after;
      const boundaryId = before ? beforeId : afterId;
      const date = boundary ? new Date(boundary) : undefined;
      if (date && !Number.isFinite(date.getTime())) {
        return reply.code(400).send({ error: 'INVALID_MESSAGE_CURSOR' });
      }
      const operator = before ? 'lt' : 'gt';
      const direction = before ? 'desc' : 'asc';
      let messages = await prisma.message.findMany({
        where: {
          chatId: roomId,
          ...(date && {
            OR: [
              { createdAt: { [operator]: date } },
              ...(boundaryId ? [{ createdAt: date, id: { [operator]: boundaryId } }] : []),
            ],
          }),
        },
        orderBy: [{ createdAt: direction }, { id: direction }],
        take: pageSize + 1,
      });

      const hasMore = messages.length > pageSize;
      messages = messages.slice(0, pageSize);
      if (before) {
        messages.reverse();
      }

      const isPetOrAi = isAiRoom(chat);

      // Filter out any artificial placeholder messages that were previously auto-created
      messages = messages.filter((m) => {
        const c = extractMessageContent(m.parts);
        return (
          !c.includes('سلام جهت‌یار! من برای یادگیری درس‌ها و حل تمرین‌ها نیاز به راهنمایی دارم.') &&
          !c.includes('من به عنوان جهت‌یار، دستیار هوشمند شما در مؤسسه جهت در کنار شما هستم!')
        );
      });

      let messageItems: any[] = messages.map((m) => {
        const content = extractMessageContent(m.parts);
        const att =
          Array.isArray(m.attachments) && m.attachments.length > 0
            ? (m.attachments[0] as any)
            : null;
        const msgSenderId =
          att?.senderId || (m.role === 'user' ? chat?.userId : 'system');
        const isFromMe = m.role === 'user' && msgSenderId === userId;
        const msgType = (att?.type || (att?.url ? 'VOICE' : 'TEXT')).toUpperCase();
        const replyToMessageId = att?.replyToMessageId || null;
        const replyToMessageSnippet = att?.replyToMessageSnippet || null;
        const senderName = isFromMe
          ? request.authUser?.name || 'کاربر'
          : (att?.senderName ||
              (isPetOrAi
                ? 'جهت‌یار (دستیار هوشمند)'
                : ((chat?.lastContext as any)?.creatorName && chat?.userId !== userId
                    ? (chat?.lastContext as any).creatorName
                    : 'مخاطب')));

        return {
          id: m.id,
          roomId: m.chatId,
          senderId: msgSenderId,
          senderName,
          senderAvatar: isFromMe ? (request.authUser as any)?.avatar || null : (isPetOrAi ? '/images/hero.png' : null),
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
        hasMore,
        total: messageItems.length,
      };
    }
  );

  // Upload voice note or chat media attachment
  fastify.post(
    '/upload',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Upload voice audio or chat media attachment',
      },
    },
    async (request, reply) => {
      const userId = request.authUser!.id;
      let buffer: Buffer | null = null;
      let rawFilename = '';
      let rawMimeType = '';
      const ALLOWED_AUDIO_EXTS = new Set(['.m4a', '.mp3', '.wav', '.aac', '.ogg', '.webm']);
      const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);
      const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);
      const ALLOWED_DOC_EXTS = new Set([
        '.pdf',
        '.doc',
        '.docx',
        '.xls',
        '.xlsx',
        '.ppt',
        '.pptx',
        '.txt',
        '.zip',
      ]);

      // 1. Multipart stream
      if ((request as any).isMultipart && (request as any).isMultipart()) {
        try {
          const data = await (request as any).file();
          if (data) {
            buffer = await data.toBuffer();
            rawFilename = data.filename || '';
            rawMimeType = (data.mimetype || '').toLowerCase();
          }
        } catch {}
      }

      // 2. Base64 or buffer in JSON body
      if (!buffer) {
        const body = (request.body as any) || {};
        const rawFile = body.file || body.audio || body.voice;
        if (Buffer.isBuffer(rawFile)) {
          buffer = rawFile;
        } else if (typeof rawFile === 'string') {
          if (rawFile.startsWith('data:audio/')) {
            const matches = rawFile.match(/^data:audio\/([a-zA-Z0-9]+);base64,(.+)$/);
            if (matches) {
              rawFilename = `voice.${matches[1].toLowerCase()}`;
              rawMimeType = `audio/${matches[1].toLowerCase()}`;
              buffer = Buffer.from(matches[2], 'base64');
            }
          } else if (rawFile.startsWith('data:image/')) {
            const matches = rawFile.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
            if (matches) {
              const imgExt = matches[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
              rawFilename = `image.${imgExt}`;
              rawMimeType = `image/${matches[1].toLowerCase()}`;
              buffer = Buffer.from(matches[2], 'base64');
            }
          } else {
            buffer = Buffer.from(rawFile, 'base64');
          }
        }
      }

      if (buffer) {
        const MAX_UPLOAD_SIZE = 25 * 1024 * 1024;
        if (buffer.length > MAX_UPLOAD_SIZE) {
          return reply.status(413).send({ error: 'File too large (max 25MB)' });
        }

        const rawExt = path.extname(rawFilename).toLowerCase();
        const isImage = rawMimeType.startsWith('image/') || ALLOWED_IMAGE_EXTS.has(rawExt);
        const isVideo = rawMimeType.startsWith('video/') || (ALLOWED_VIDEO_EXTS.has(rawExt) && !rawMimeType.startsWith('audio/'));
        const isDoc = !isImage && !isVideo && ALLOWED_DOC_EXTS.has(rawExt);

        let filename: string;
        let uploadDir: string;
        let publicUrl: string;

        if (isImage) {
          const ext = ALLOWED_IMAGE_EXTS.has(rawExt) ? rawExt : '.png';
          filename = `chat_img_${userId}_${Date.now()}${ext}`;
          uploadDir = path.resolve(process.cwd(), 'uploads/images');
          publicUrl = `/api/v1/images/${filename}`;
        } else if (isVideo) {
          const ext = ALLOWED_VIDEO_EXTS.has(rawExt) ? rawExt : '.mp4';
          filename = `chat_vid_${userId}_${Date.now()}${ext}`;
          uploadDir = path.resolve(process.cwd(), 'uploads/chat');
          publicUrl = `/api/v1/audio/${filename}`;
        } else if (isDoc) {
          const ext = ALLOWED_DOC_EXTS.has(rawExt) ? rawExt : '.bin';
          filename = `chat_file_${userId}_${Date.now()}${ext}`;
          uploadDir = path.resolve(process.cwd(), 'uploads/chat');
          publicUrl = `/api/v1/audio/${filename}`;
        } else {
          let sniffedExt = '';
          if (buffer.length >= 12) {
            if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
              sniffedExt = '.webm';
            } else if (buffer.toString('ascii', 0, 4) === 'OggS') {
              sniffedExt = '.ogg';
            } else if (buffer.toString('ascii', 0, 4) === 'RIFF') {
              sniffedExt = '.wav';
            } else if (buffer.toString('ascii', 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) {
              sniffedExt = '.mp3';
            } else if (buffer.toString('ascii', 4, 8) === 'ftyp') {
              sniffedExt = '.m4a';
            }
          }
          const ext = sniffedExt || (ALLOWED_AUDIO_EXTS.has(rawExt) ? rawExt : '.m4a');
          filename = `voice_${userId}_${Date.now()}${ext}`;
          uploadDir = path.resolve(process.cwd(), 'uploads/audio');
          publicUrl = `/api/v1/audio/${filename}`;
        }

        await fs.promises.mkdir(uploadDir, { recursive: true });
        const filePath = path.join(uploadDir, filename);
        await fs.promises.writeFile(filePath, buffer);

        return reply.status(201).send({
          success: true,
          url: publicUrl,
          mediaUrl: publicUrl,
          filename,
          size: buffer.length,
        });
      }

      return reply.status(400).send({ error: 'No file provided' });
    }
  );

  // Save completed dialogue turn (user message + assistant message)
  fastify.post(
    '/rooms/:roomId/turn',
    {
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
    },
    async (request, reply) => {
      const { roomId } = request.params as { roomId: string };
      const body = (request.body as any) || {};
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
        } catch {}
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
              parts: [{ type: 'text', text: userText || 'پیام صوتی' }],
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
        } catch {}
      }

      if (aiText && chat) {
        try {
          aiRecord = await prisma.message.create({
            data: {
              chatId: roomId,
              role: 'assistant',
              parts: [{ type: 'text', text: aiText }],
            },
          });
        } catch {}
      }

      return reply.status(201).send({
        success: true,
        userMessage: userRecord,
        assistantMessage: aiRecord,
      });
    }
  );

  // Send message to chat room
  fastify.post(
    '/rooms/:roomId/messages',
    {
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
    },
    async (request, reply) => {
      const { roomId } = request.params as { roomId: string };
      const body = (request.body as any) || {};
      const userId = request.authUser!.id;

      const content = body.content || body.text || '';
      const type = (body.type || 'TEXT').toUpperCase();
      const mediaUrl = body.mediaUrl || null;
      const fileName = body.fileName || null;
      const fileSizeBytes = body.fileSizeBytes ?? null;
      const audioDurationSec = body.audioDurationSec ?? null;
      const waveformSamples = body.waveformSamples ?? null;
      const replyToMessageId = body.replyToMessageId || body.replyToId || null;
      let replyToMessageSnippet = body.replyToMessageSnippet || body.replyToSnippet || null;
      const clientMessageId = body.clientMessageId;
      const hasClientMessageId = clientMessageId !== undefined;
      if (hasClientMessageId && (
        typeof clientMessageId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientMessageId) ||
        typeof content !== 'string' || !content.trim() || content.length > 4000 ||
        type !== 'TEXT' || mediaUrl ||
        (replyToMessageId != null && typeof replyToMessageId !== 'string')
      )) {
        return reply.code(400).send({ error: 'INVALID_MESSAGE' });
      }

      let chat = await prisma.chat.findUnique({ where: { id: roomId } });
      if (!chat && !hasClientMessageId) {
        try {
          chat = await prisma.chat.create({
            data: {
              id: roomId,
              title: 'گفتگو',
              userId,
              visibility: 'private',
            },
          });
        } catch {
          // Ignore conflict or non-UUID id
        }
      }

      if (!chat || !canAccessRoom(chat, userId)) return reply.code(404).send({ error: 'ROOM_NOT_FOUND' });
      if (hasClientMessageId) {
        const context = chat.lastContext as { type?: string } | null;
        const channel = context?.type?.toUpperCase() === 'CHANNEL';
        const canWriteChannel = chat.userId === userId || request.authUser?.role === 'ADMIN';
        if ((channel && !canWriteChannel) || isAiRoom(chat) || await prisma.stream.count({ where: { chatId: roomId } })) {
          return reply.code(403).send({ error: 'ROOM_READ_ONLY' });
        }
        if (replyToMessageId) {
          const original = await prisma.message.findFirst({
            where: { id: replyToMessageId, chatId: roomId },
            select: { parts: true },
          });
          if (!original) return reply.code(400).send({ error: 'INVALID_MESSAGE_REPLY' });
          replyToMessageSnippet = extractMessageContent(original.parts).slice(0, 160) || 'پیوست پیام';
        }
      }

      let messageRecord;
      if (chat) {
        try {
          messageRecord = await prisma.message.create({
            data: {
              ...(hasClientMessageId && { id: clientMessageId }),
              chatId: roomId,
              role: 'user',
              parts: [{ type: 'text', text: content }],
              attachments: [
                {
                  senderId: userId,
                  senderName: request.authUser?.name || 'کاربر',
                  url: mediaUrl,
                  name: fileName,
                  size: fileSizeBytes,
                  duration: audioDurationSec,
                  waveformSamples,
                  type,
                  replyToMessageId,
                  replyToMessageSnippet,
                },
              ],
            },
          });
        } catch (error) {
          if (hasClientMessageId && error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            const previous = await prisma.message.findUnique({ where: { id: clientMessageId } });
            const first = Array.isArray(previous?.attachments) ? previous.attachments[0] : null;
            const attachment = first as { senderId?: string; replyToMessageId?: string | null } | null;
            if (previous?.chatId !== roomId || attachment?.senderId !== userId ||
                (attachment.replyToMessageId ?? null) !== replyToMessageId ||
                extractMessageContent(previous.parts) !== content) {
              return reply.code(409).send({ error: 'MESSAGE_ID_CONFLICT' });
            }
            messageRecord = previous;
          } else {
            request.log.error(error, 'Failed to persist chat message');
          }
        }
      }

      if (!messageRecord) return reply.code(500).send({ error: 'MESSAGE_NOT_SAVED' });

      const isPetOrAi =
        chat &&
        (chat.id.includes('ai') ||
          chat.title.includes('جهت‌یار') ||
          chat.title.includes('هد‌هد') ||
          chat.title.includes('هوش') ||
          chat.title.includes('صوتی') ||
          chat.title.includes('AI') ||
          (chat.lastContext &&
            ((chat.lastContext as any).mode === 'voice' ||
              (chat.lastContext as any).source === 'roadmap_pet' ||
              (chat.lastContext as any).type === 'AI')));

      // Auto-reply from pet agent if chat is an AI/companion room
      if (isPetOrAi && (content || type === 'VOICE') && chat) {
        let aiReplyText = '';
        const aiServiceUrl =
          process.env.AI_SERVICE_URL || process.env.AI_API_URL || 'http://localhost:3002';

        const isVoicePlaceholder =
          type === 'VOICE' &&
          (!content ||
            content.startsWith('🎤') ||
            content === 'پیام صوتی' ||
            !content.trim());

        const userPrompt = isVoicePlaceholder
          ? 'کاربر یک پیام صوتی برای جهت‌یار ارسال کرده است. به عنوان جهت‌یار، با لحنی گرم، صمیمی و دوستانه پاسخ بده که صدایش را شنیدی و بپرس چطور می‌توانی به او در یادگیری، رفع اشکال یا پیشروی در درس‌هایش کمک کنی.'
          : content;

        try {
          const aiResponse = await fetch(`${aiServiceUrl}/ai/v1/chat/stream`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json, text/plain',
            },
            body: JSON.stringify({
              messages: [{ role: 'user', content: userPrompt }],
              stream: false,
            }),
          });
          if (aiResponse.ok) {
            const contentType = aiResponse.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const data = await aiResponse.json();
              aiReplyText = data.text || data.message || data.response || '';
            } else {
              aiReplyText = (await aiResponse.text()).trim();
            }
          }
        } catch (err) {
          fastify.log.warn({ err }, '[Chat] Failed to get response from AI service');
        }

        if (!aiReplyText) {
          if (isVoicePlaceholder) {
            aiReplyText =
              'سلام دوست من! پیام صوتی‌ات رو با گوش جان شنیدم. 🎙️ آماده‌ام در حل تمرین‌ها و یادگیری درس‌ها کمکت کنم؛ چه سوالی داری؟';
          } else if (content.includes('ورد') || content.includes('word') || content.includes('Word')) {
            aiReplyText =
              'در نرم‌افزار مایکروسافت ورد، می‌توانید از زبانه Insert برای افزودن جدول و تصاویر و از تب Layout برای تنظیم حاشیه‌های صفحه استفاده کنید. کلید میانبر ذخیره سریع هم Ctrl + S است.';
          } else if (content.includes('اکسل') || content.includes('excel') || content.includes('Excel')) {
            aiReplyText =
              'برای فرمول‌نویسی در اکسل همیشه فرمول را با علامت = آغاز کنید. برای نمونه، فرمول =SUM(A1:A10) مجموع مقادیر و =AVERAGE(A1:A10) میانگین را محاسبه می‌کند.';
          } else if (content.includes('سلام') || content.includes('درود')) {
            aiReplyText =
              'سلام دوست من! آماده‌ام تا در حل تمرین‌ها، درک مفاهیم درس‌ها و پیشروی در نقشه راه همراهت باشم. چه سوالی داری؟';
          } else {
            aiReplyText =
              'سلام دوست خوبم! پیام شما رو دریافت کردم. آماده‌ام تا در یادگیری مفاهیم درسی، حل تمرین‌ها و پیشروی در نقشه راه همراهت باشم. چه سوالی داری؟';
          }
        }

        if (aiReplyText) {
          try {
            await prisma.message.create({
              data: {
                chatId: roomId,
                role: 'assistant',
                parts: [{ type: 'text', text: aiReplyText }],
              },
            });
          } catch {}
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
    }
  );

  // Mark message as read
  fastify.post(
    '/messages/:messageId/read',
    {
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
    },
    async (request, reply) => {
      const { messageId } = request.params as { messageId: string };
      const userId = request.authUser!.id;
      const message = await prisma.message.findUnique({
        where: { id: messageId },
        select: {
          id: true,
          chatId: true,
          createdAt: true,
          chat: { select: { userId: true, visibility: true, lastContext: true } },
        },
      });
      if (!message || !canAccessRoom(message.chat, userId)) {
        return reply.code(404).send({ error: 'MESSAGE_NOT_FOUND' });
      }
      await prisma.$executeRaw`
        INSERT INTO "ChatReadState" ("chatId", "userId", "readThrough", "messageId")
        VALUES (${message.chatId}, ${userId}, ${message.createdAt}, ${message.id})
        ON CONFLICT ("chatId", "userId") DO UPDATE
          SET "readThrough" = EXCLUDED."readThrough", "messageId" = EXCLUDED."messageId"
          WHERE ("ChatReadState"."readThrough", "ChatReadState"."messageId") <
                (EXCLUDED."readThrough", EXCLUDED."messageId")
      `;
      return {
        success: true,
        messageId,
        roomId: message.chatId,
        status: 'READ',
        readAt: new Date().toISOString(),
      };
    }
  );

  // Delete specific message
  fastify.delete(
    '/rooms/:roomId/messages/:messageId',
    {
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
    },
    async (request, reply) => {
      const { roomId, messageId } = request.params as { roomId: string; messageId: string };
      const userId = request.authUser!.id;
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
        await prisma.vote.deleteMany({ where: { messageId } });
        await prisma.message.delete({ where: { id: messageId } });
      } catch (err) {
        request.log.error({ err }, 'Error deleting message');
      }
      return { success: true, messageId };
    }
  );

  // Clear all messages in a chat room
  fastify.delete(
    '/rooms/:roomId/messages',
    {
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
    },
    async (request, reply) => {
      const { roomId } = request.params as { roomId: string };
      const userId = request.authUser!.id;
      const userRole = request.authUser?.role?.toUpperCase();

      const chat = await prisma.chat.findUnique({ where: { id: roomId } });
      if (!chat) {
        return reply.status(404).send({ error: 'Chat room not found' });
      }

      const lastContext = (chat.lastContext as any) || {};
      const isParticipant = chat.userId === userId || lastContext.targetUserId === userId;

      if (userRole !== 'ADMIN' && !isParticipant) {
        return reply.status(403).send({ error: 'Permission denied to clear this chat' });
      }

      try {
        await prisma.vote.deleteMany({ where: { chatId: roomId } });
        await prisma.message.deleteMany({ where: { chatId: roomId } });
      } catch (err) {
        request.log.error({ err }, 'Error clearing room messages');
      }
      return { success: true, roomId };
    }
  );

  // Delete chat room
  fastify.delete(
    '/rooms/:roomId',
    {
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
    },
    async (request, reply) => {
      const { roomId } = request.params as { roomId: string };
      const userId = request.authUser!.id;
      const userRole = request.authUser?.role?.toUpperCase();

      const chat = await prisma.chat.findUnique({ where: { id: roomId } });
      if (!chat) {
        return reply.status(404).send({ error: 'Chat room not found' });
      }

      const lastContext = (chat.lastContext as any) || {};
      const isParticipant = chat.userId === userId || lastContext.targetUserId === userId;

      // 1. Strict Authorization check: Non-admins and non-participants cannot delete or mutate this room
      if (userRole !== 'ADMIN' && !isParticipant) {
        return reply.status(403).send({ error: 'Permission denied to delete this chat room' });
      }

      // 2. If room is public (channel/group) and caller is not admin: hide it for this user only
      if (chat.visibility === 'public' && userRole !== 'ADMIN') {
        const hiddenFor = Array.isArray(lastContext.hiddenFor) ? [...lastContext.hiddenFor] : [];
        if (!hiddenFor.includes(userId)) {
          hiddenFor.push(userId);
        }
        await prisma.chat.update({
          where: { id: roomId },
          data: {
            lastContext: {
              ...lastContext,
              hiddenFor,
            },
          },
        });
        return { success: true, roomId };
      }

      // 3. If direct private chat with two participants and caller is not admin: hide it for the requesting participant
      const hasOtherParticipant = Boolean(
        lastContext.targetUserId && lastContext.targetUserId !== chat.userId
      );
      if (userRole !== 'ADMIN' && hasOtherParticipant) {
        const hiddenFor = Array.isArray(lastContext.hiddenFor) ? [...lastContext.hiddenFor] : [];
        if (!hiddenFor.includes(userId)) {
          hiddenFor.push(userId);
        }
        const bothParticipantsHidden =
          hiddenFor.includes(chat.userId) && hiddenFor.includes(lastContext.targetUserId);

        if (!bothParticipantsHidden) {
          await prisma.chat.update({
            where: { id: roomId },
            data: {
              lastContext: {
                ...lastContext,
                hiddenFor,
              },
            },
          });
          return { success: true, roomId };
        }
      }

      // 4. Admin or all participants have hidden/deleted the room: delete room and relations atomically
      try {
        await prisma.$transaction([
          prisma.vote.deleteMany({ where: { chatId: roomId } }),
          prisma.stream.deleteMany({ where: { chatId: roomId } }),
          prisma.message.deleteMany({ where: { chatId: roomId } }),
          prisma.chat.delete({ where: { id: roomId } }),
        ]);
      } catch (err) {
        request.log.error({ err }, 'Hard delete room failed, marking as deleted');
        try {
          await prisma.chat.update({
            where: { id: roomId },
            data: {
              visibility: 'deleted',
              lastContext: {
                ...lastContext,
                isDeleted: true,
                deletedAt: new Date().toISOString(),
              },
            },
          });
        } catch (_) {}
      }
      return { success: true, roomId };
    }
  );

  // AI chat stream and session management (/api/v1/chat/stream)
  fastify.post(
    '/stream',
    {
      preHandler: [optionalAuthenticate],
      schema: {
        tags: ['Chat'],
        summary: 'Stream AI chat or initialize session',
      },
    },
    async (request, reply) => {
      const body = (request.body as any) || {};

      // 0. Audio transcription / STT proxy if file or audio upload is received
      if (body.file) {
        const aiServiceUrl =
          process.env.AI_SERVICE_URL || process.env.AI_API_URL || 'http://localhost:3002';
        try {
          const aiResponse = await fetch(`${aiServiceUrl}/ai/v1/audio/stt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              file: body.file,
              language: body.language || 'fa',
            }),
          });
          if (aiResponse.ok) {
            const data = await aiResponse.json();
            return reply.send(data);
          }
        } catch {}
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
          } catch {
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
            if (done) break;
            reply.raw.write(value);
          }
          reply.raw.end();
          return;
        }
      } catch (err: any) {
        request.log.error({ err }, 'AI service unreachable or failed');
      }

      // Propagate error via SSE if AI Service is unreachable - do not use fake fallback text
      reply.raw.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      reply.raw.setHeader('Cache-Control', 'no-cache');
      reply.raw.setHeader('Connection', 'keep-alive');
      reply.raw.setHeader('Transfer-Encoding', 'chunked');

      reply.raw.write(
        `event: error\ndata: ${JSON.stringify({
          error: 'AI service unreachable or stream failed',
        })}\n\n`
      );
      reply.raw.end();
    }
  );

  // Get session details or sessions list
  fastify.get(
    '/stream',
    {
      preHandler: [optionalAuthenticate],
      schema: {
        tags: ['Chat'],
        summary: 'List chat stream sessions',
      },
    },
    async (request) => {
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
    }
  );

  fastify.get(
    '/stream/:sessionId',
    {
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
    },
    async (request) => {
      const { sessionId } = request.params as { sessionId: string };
      const chat = await prisma.chat.findUnique({
        where: { id: sessionId },
        include: { messages: true },
      });
      return {
        success: true,
        chat: chat || { id: sessionId, title: 'گفتگوی صوتی', messages: [] },
      };
    }
  );

  // Update session
  fastify.patch(
    '/stream/:sessionId',
    {
      preHandler: [optionalAuthenticate],
    },
    async (request) => {
      const { sessionId } = request.params as { sessionId: string };
      const body = (request.body as any) || {};
      try {
        const chat = await prisma.chat.update({
          where: { id: sessionId },
          data: {
            title: body.title,
            lastContext: body.metadata,
          },
        });
        return { success: true, chat };
      } catch {
        return { success: true, chat: { id: sessionId, ...body } };
      }
    }
  );

  // Delete session
  fastify.delete(
    '/stream/:sessionId',
    {
      preHandler: [optionalAuthenticate],
    },
    async (request) => {
      const { sessionId } = request.params as { sessionId: string };
      try {
        await prisma.chat.delete({ where: { id: sessionId } });
      } catch {}
      return { success: true };
    }
  );
};
