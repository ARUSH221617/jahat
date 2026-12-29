import fs from 'fs';
import path from 'path';
import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../../database/index.js';
import { authenticate, requirePermission, requireRoles } from '../../middleware/auth.js';
import { AuthService } from '../auth/auth.service.js';

export const userRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Get Current User Profile
  fastify.get(
    '/me',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Get current user full profile',
      },
    },
    async (request, reply) => {
      const user = await prisma.user.findUnique({
        where: { id: request.authUser!.id },
        include: {
          certificates: true,
          lessonProgress: true,
          orders: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      });

      if (!user) {
        return reply.status(404).send({ error: 'User not found' });
      }

      return { user };
    }
  );

  // Update Profile
  fastify.patch(
    '/me',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Update current user profile info',
        body: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            avatar: { type: 'string' },
            mobile: { type: 'string' },
            otpCode: { anyOf: [{ type: 'string' }, { type: 'number' }] },
          },
        },
      },
    },
    async (request, reply) => {
      const { name, avatar, mobile, otpCode } = request.body as {
        name?: string;
        avatar?: string;
        mobile?: string;
        otpCode?: string | number;
      };

      const currentUser = await prisma.user.findUnique({
        where: { id: request.authUser!.id },
        select: { id: true, mobile: true },
      });

      if (!currentUser) {
        return reply.status(404).send({ error: 'کاربر یافت نشد' });
      }

      let targetMobile = currentUser.mobile;
      const rawMobile = mobile ? mobile.trim().replace(/[\s-]/g, '') : '';
      const cleanMobile = rawMobile ? AuthService.normalizeMobile(rawMobile) : '';

      if (cleanMobile && cleanMobile !== currentUser.mobile) {
        if (!/^09\d{9}$/.test(cleanMobile)) {
          return reply.status(400).send({
            error: 'فرمت شماره موبایل نامعتبر است (مثال: 09123456789)',
          });
        }

        const existingUser = await prisma.user.findUnique({
          where: { mobile: cleanMobile },
          select: { id: true },
        });

        if (existingUser && existingUser.id !== request.authUser!.id) {
          return reply.status(400).send({
            error: 'این شماره موبایل قبلاً توسط کاربر دیگری ثبت شده است',
          });
        }

        if (otpCode === undefined || otpCode === null || String(otpCode).trim() === '') {
          return reply.status(400).send({
            error: 'جهت تغییر شماره موبایل، ورود کد تایید ارسال شده الزامی است',
            requireOtp: true,
          });
        }

        const parsedOtp = Number(String(otpCode).trim());
        if (!Number.isFinite(parsedOtp)) {
          return reply.status(400).send({
            error: 'کد تایید باید به صورت عددی وارد شود',
          });
        }

        try {
          await AuthService.verifyOtp(cleanMobile, parsedOtp, true);
        } catch (otpErr: any) {
          return reply.status(400).send({
            error: otpErr?.message || 'کد تایید شماره موبایل نامعتبر یا منقضی شده است',
          });
        }

        targetMobile = cleanMobile;
      }

      const trimmedName = name !== undefined ? name.trim() : undefined;

      let updated;
      try {
        updated = await prisma.user.update({
          where: { id: request.authUser!.id },
          data: {
            ...(trimmedName !== undefined && { name: trimmedName }),
            ...(avatar !== undefined && { avatar }),
            ...(targetMobile !== currentUser.mobile && { mobile: targetMobile }),
          },
        });
      } catch (err: any) {
        if (err?.code === 'P2002') {
          return reply.status(400).send({
            error: 'این شماره موبایل قبلاً توسط کاربر دیگری ثبت شده است',
          });
        }
        throw err;
      }
      return { success: true, user: updated };
    }
  );

  const handleAvatarUpload = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.authUser!.id;
    const body = (request.body as any) || {};

    let buffer: Buffer | null = null;
    let filename = `avatar_${userId}_${Date.now()}.jpg`;

    // 1. Check if multipart file buffer is provided
    const rawFile = body.avatar || body.file;
    if (Buffer.isBuffer(rawFile)) {
      buffer = rawFile;
    } else if (rawFile && typeof rawFile === 'object' && rawFile.data && Array.isArray(rawFile.data)) {
      buffer = Buffer.from(rawFile.data);
    } else if (typeof rawFile === 'string') {
      if (rawFile.startsWith('data:image/')) {
        const matches = rawFile.match(/^data:image\/([a-zA-Z0-9]+);base64,(.+)$/);
        if (matches) {
          const format = matches[1].toLowerCase();
          const allowedFormats = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
          if (!allowedFormats.includes(format)) {
            return reply.status(400).send({
              error: 'INVALID_IMAGE_FORMAT',
              message: 'فقط فرمت‌های تصویری jpg, png, webp, gif برای آواتار مجاز هستند',
            });
          }
          const ext = format === 'jpeg' ? 'jpg' : format;
          filename = `avatar_${userId}_${Date.now()}.${ext}`;
          buffer = Buffer.from(matches[2], 'base64');
        }
      } else if (rawFile.startsWith('http://') || rawFile.startsWith('https://')) {
        const updated = await prisma.user.update({
          where: { id: userId },
          data: { avatar: rawFile },
        });
        return reply.send({
          success: true,
          avatar: rawFile,
          avatarUrl: rawFile,
          avatar_url: rawFile,
          user: updated,
        });
      }
    }

    if (buffer) {
      const uploadDir = path.resolve(process.cwd(), 'uploads/avatars');
      await fs.promises.mkdir(uploadDir, { recursive: true });
      const filePath = path.join(uploadDir, filename);
      await fs.promises.writeFile(filePath, buffer);

      const avatarPath = `/api/v1/images/${filename}`;
      const updated = await prisma.user.update({
        where: { id: userId },
        data: { avatar: avatarPath },
      });

      return reply.send({
        success: true,
        avatar: avatarPath,
        avatarUrl: avatarPath,
        avatar_url: avatarPath,
        url: avatarPath,
        user: updated,
      });
    }

    // If only name or other fields passed via POST
    if (body.name || body.avatar) {
      const updated = await prisma.user.update({
        where: { id: userId },
        data: {
          ...(body.name && { name: body.name }),
          ...(body.avatar && { avatar: body.avatar }),
        },
      });
      return reply.send({
        success: true,
        avatar: updated.avatar,
        avatarUrl: updated.avatar,
        avatar_url: updated.avatar,
        user: updated,
      });
    }

    return reply.status(400).send({ error: 'No image file or avatar data provided' });
  };

  // Upload user avatar / Update profile via POST
  fastify.post(
    '/me',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Upload user avatar or update profile info',
      },
    },
    handleAvatarUpload
  );

  fastify.post(
    '/me/avatar',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Upload user avatar image',
      },
    },
    handleAvatarUpload
  );

  fastify.post(
    '/avatar',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Users'],
        summary: 'Upload user avatar image',
      },
    },
    handleAvatarUpload
  );

  // Admin List Users
  fastify.get(
    '/',
    {
      preHandler: [requireRoles('ADMIN'), requirePermission('users.access')],
      schema: {
        tags: ['Users'],
        summary: 'Admin list all users with pagination and search',
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 20 },
            search: { type: 'string' },
            role: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { page = 1, limit = 20, search, role } = request.query as {
        page?: number;
        limit?: number;
        search?: string;
        role?: string;
      };

      const skip = (Number(page) - 1) * Number(limit);
      const where: any = {};

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { mobile: { contains: search } },
        ];
      }

      if (role) {
        where.role = role;
      }

      const [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          skip,
          take: Number(limit),
          orderBy: { createdAt: 'desc' },
          include: {
            _count: {
              select: { orders: true, certificates: true, posts: true },
            },
          },
        }),
        prisma.user.count({ where }),
      ]);

      return {
        users,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          totalPages: Math.ceil(total / Number(limit)),
        },
      };
    }
  );

  // Admin Update User Role
  fastify.patch(
    '/:id/role',
    {
      preHandler: [requireRoles('ADMIN'), requirePermission('users.access')],
      schema: {
        tags: ['Users'],
        summary: 'Admin update user role',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['role'],
          properties: {
            role: {
              type: 'string',
              enum: ['USER', 'WRITER', 'SUPER_WRITER', 'ADMIN', 'AGENT'],
            },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { role } = request.body as { role: any };

      const user = await prisma.user.update({
        where: { id },
        data: { role },
      });

      return { user };
    }
  );
};
