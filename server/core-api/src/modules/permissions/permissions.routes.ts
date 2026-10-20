import {
  FastifyInstance,
  FastifyPluginAsync,
  FastifyReply,
  FastifyRequest,
} from 'fastify';
import { authenticate, hasPermission } from '../../middleware/auth.js';
import {
  PermissionMap,
  getDefaultPermissions,
  getPermissions,
  getRolePermissions,
  savePermissions,
} from '../../lib/permissions.js';

function isServiceRequest(request: FastifyRequest): boolean {
  const configuredKey = process.env.INTERNAL_SERVICE_KEY;
  const serviceKey = request.headers['x-internal-service-key'];
  return Boolean(configuredKey && serviceKey === configuredKey);
}

async function requireMatrixRead(
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (isServiceRequest(request)) return;

  if (!request.authUser) {
    await authenticate(request, reply);
  }
  if (!request.authUser) return;

  const role = (request.authUser.role || '').toUpperCase();
  const permissions = await getPermissions();

  if (!permissions[role]) {
    return reply.status(403).send({
      success: false,
      error: 'FORBIDDEN',
      message: 'Permission matrix is restricted to staff roles',
    });
  }
}

async function requireMatrixWrite(
  request: FastifyRequest,
  reply: FastifyReply
) {
  if (isServiceRequest(request)) return;

  if (!request.authUser) {
    await authenticate(request, reply);
  }
  if (!request.authUser) return;

  const role = (request.authUser.role || '').toUpperCase();
  if (role !== 'ADMIN') {
    return reply.status(403).send({
      success: false,
      error: 'FORBIDDEN',
      message: 'Permission matrix modification is restricted to ADMIN role',
    });
  }
}

export const permissionRoutes: FastifyPluginAsync = async (
  fastify: FastifyInstance
) => {
  // GET /api/v1/permissions/me — permissions of the current user's role
  fastify.get(
    '/me',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Permissions'],
        summary: 'Get the effective permissions of the current user role',
      },
    },
    async (request) => {
      const role = request.authUser!.role;
      return {
        success: true,
        role,
        permissions: await getRolePermissions(role),
      };
    }
  );

  // GET /api/v1/permissions — full permission matrix (admin panel / service)
  fastify.get(
    '/',
    {
      preHandler: [requireMatrixRead],
      schema: {
        tags: ['Permissions'],
        summary: 'Get the full role permission matrix and defaults',
      },
    },
    async () => {
      const [permissions, defaults] = await Promise.all([
        getPermissions(),
        Promise.resolve(getDefaultPermissions()),
      ]);
      return { success: true, permissions, defaults };
    }
  );

  // PUT /api/v1/permissions — persist the role permission matrix
  fastify.put(
    '/',
    {
      preHandler: [requireMatrixWrite],
      schema: {
        tags: ['Permissions'],
        summary: 'Replace the role permission matrix',
        body: {
          type: 'object',
          required: ['permissions'],
          properties: {
            permissions: { type: 'object' },
          },
        },
      },
    },
    async (request, reply) => {
      const body = request.body as { permissions?: PermissionMap };

      if (
        !body?.permissions ||
        typeof body.permissions !== 'object' ||
        Array.isArray(body.permissions)
      ) {
        return reply.status(400).send({
          success: false,
          error: 'INVALID_PERMISSIONS_PAYLOAD',
          message: 'permissions must be an object keyed by role',
        });
      }

      try {
        const permissions = await savePermissions(body.permissions);
        return { success: true, permissions };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message === 'INVALID_PERMISSIONS_PAYLOAD') {
          return reply.status(400).send({
            success: false,
            error: message,
            message: 'permissions must be an object keyed by role',
          });
        }
        return reply.status(500).send({
          success: false,
          error: 'PERMISSIONS_SAVE_FAILED',
          message,
        });
      }
    }
  );
};
