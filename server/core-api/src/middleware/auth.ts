import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../database/index.js';

export interface AuthUser {
  id: string;
  mobile: string;
  role: string;
  name?: string | null;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    user: AuthUser;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUser;
    internalService?: {
      name: string;
      scopes: string[];
    };
  }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    const authHeader = request.headers.authorization;
    let token: string | undefined;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (request.cookies && request.cookies.token) {
      token = request.cookies.token;
    }

    if (!token) {
      return reply.status(401).send({ error: 'Authentication token required' });
    }

    const decoded = request.server.jwt.verify<AuthUser>(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, mobile: true, role: true, name: true },
    });

    if (!user) {
      return reply.status(401).send({ error: 'User not found or inactive' });
    }

    request.authUser = user;
  } catch (err) {
    return reply.status(401).send({ error: 'Invalid or expired authentication token' });
  }
}

export async function optionalAuthenticate(request: FastifyRequest) {
  try {
    const authHeader = request.headers.authorization;
    let token: string | undefined;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    } else if (request.cookies && request.cookies.token) {
      token = request.cookies.token;
    }

    if (!token) return;

    const decoded = request.server.jwt.verify<AuthUser>(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, mobile: true, role: true, name: true },
    });

    if (user) {
      request.authUser = user;
    }
  } catch {}
}

export function requireRoles(...allowedRoles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    if (!request.authUser) return;

    const userRole = request.authUser.role?.toUpperCase();
    const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());

    if (!normalizedAllowed.includes(userRole)) {
      return reply.status(403).send({ success: false, error: 'Forbidden: Insufficient role permissions' });
    }
  };
}

const DEFAULT_ROLE_PERMISSIONS: Record<string, Record<string, boolean>> = {
  ADMIN: {
    '*': true,
  },
  SUPER_WRITER: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': false,
    'blog.needsApproval': false,
    'blog.approveActions': true,
    'media.access': true,
    'media.viewAll': false,
    'media.deleteDirect': false,
    'media.editDirect': false,
    'media.requestApproval': true,
    'media.approveActions': true,
    'courses.access': true,
    'exams.access': true,
  },
  WRITER: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': false,
    'blog.needsApproval': true,
    'blog.approveActions': false,
    'media.access': true,
    'media.viewAll': false,
    'media.deleteDirect': false,
    'media.editDirect': false,
    'media.requestApproval': true,
    'media.approveActions': false,
    'courses.access': true,
    'exams.access': false,
  },
  AGENT: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': false,
    'blog.needsApproval': true,
    'blog.approveActions': false,
    'media.access': true,
    'media.viewAll': true,
    'media.deleteDirect': false,
    'media.editDirect': false,
    'media.requestApproval': true,
    'media.approveActions': false,
    'courses.access': true,
    'memory.access': true,
  },
  USER: {
    'courses.access': false,
    'media.access': false,
  },
};

export function hasPermission(role: string, permission: string): boolean {
  const normalizedRole = role?.toUpperCase();
  if (normalizedRole === 'ADMIN') return true;

  const permissions = DEFAULT_ROLE_PERMISSIONS[normalizedRole];
  if (!permissions) return false;
  if (permissions['*']) return true;

  return !!permissions[permission];
}

export function requirePermission(permission: string) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await authenticate(request, reply);
    if (!request.authUser) return;

    if (!hasPermission(request.authUser.role, permission)) {
      return reply.status(403).send({
        success: false,
        error: 'FORBIDDEN',
        message: `Missing required permission: ${permission}`,
      });
    }
  };
}

