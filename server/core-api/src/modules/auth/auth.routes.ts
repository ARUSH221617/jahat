import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { AuthService } from './auth.service.js';
import { authenticate } from '../../middleware/auth.js';

export const authRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Send OTP
  fastify.post(
    '/send-otp',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Send OTP to mobile',
        body: {
          type: 'object',
          required: ['mobile'],
          properties: {
            mobile: { type: 'string' },
            flow: { type: 'string', enum: ['login', 'register'] },
          },
        },
      },
    },
    async (request, reply) => {
      const { mobile, flow } = request.body as { mobile: string; flow?: 'login' | 'register' };
      if (!mobile) {
        return reply.status(400).send({ error: 'Mobile number is required' });
      }
      try {
        const result = await AuthService.sendOtp(mobile, flow);
        return result;
      } catch (err: any) {
        return reply.status(400).send({ error: err.message || 'Failed to send OTP' });
      }
    }
  );

  // Verify OTP
  fastify.post(
    '/verify-otp',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Verify OTP and issue JWT session token',
        body: {
          type: 'object',
          required: ['mobile', 'code'],
          properties: {
            mobile: { type: 'string' },
            code: { type: 'number' },
            fingerprint: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { mobile, code, fingerprint } = request.body as {
        mobile: string;
        code: number;
        fingerprint?: string;
      };

      if (!mobile || !code) {
        return reply.status(400).send({ error: 'Mobile and code are required' });
      }

      try {
        const { user, isNewUser } = await AuthService.verifyOtp(mobile, code);
        if (!user) {
          return reply.status(400).send({ error: 'کاربر یافت نشد' });
        }
        const token = fastify.jwt.sign(
          { id: user.id, mobile: user.mobile, role: user.role, name: user.name },
          { expiresIn: '30d' }
        );

        const deviceFingerprint =
          fingerprint ||
          (request.headers['user-agent'] as string) ||
          `generic_${user.id}_${Date.now()}`;

        await AuthService.registerDeviceSession(user.id, deviceFingerprint, token);

        reply.setCookie('token', token, {
          path: '/',
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 30 * 24 * 60 * 60,
        });

        return {
          success: true,
          token,
          user: {
            id: user.id,
            mobile: user.mobile,
            role: user.role,
            name: user.name,
            avatar: user.avatar,
          },
          isNewUser,
        };
      } catch (err: any) {
        return reply.status(400).send({ error: err.message || 'OTP verification failed' });
      }
    }
  );

  // Logout
  fastify.post(
    '/logout',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Logout user and revoke session',
      },
    },
    async (request, reply) => {
      const authHeader = request.headers.authorization;
      const token =
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null) ||
        request.cookies.token;
      if (token) {
        await AuthService.revokeSession(token);
      }
      reply.clearCookie('token', { path: '/' });
      return { success: true, message: 'Logged out successfully' };
    }
  );

  // Get current user session (supports both GET and POST)
  const sessionHandler = async (request: any) => {
    return { user: request.authUser };
  };

  fastify.get(
    '/session',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Get active user session profile',
      },
    },
    sessionHandler
  );

  fastify.post(
    '/session',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Auth'],
        summary: 'Get active user session profile (POST fallback)',
      },
    },
    sessionHandler
  );
};
