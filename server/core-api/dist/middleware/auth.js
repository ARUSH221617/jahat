import { prisma } from '../database/index.js';
import { hasPermission } from '../lib/permissions.js';
export { hasPermission };
export async function authenticate(request, reply) {
    try {
        const authHeader = request.headers.authorization;
        let token;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
        }
        else if (request.cookies && request.cookies.token) {
            token = request.cookies.token;
        }
        else if (request.query?.token || request.query?.bearer) {
            token = (request.query?.token || request.query?.bearer);
        }
        if (!token) {
            return reply.status(401).send({ error: 'Authentication token required' });
        }
        const decoded = request.server.jwt.verify(token);
        const user = await prisma.user.findUnique({
            where: { id: decoded.id },
            select: { id: true, mobile: true, role: true, name: true },
        });
        if (!user) {
            return reply.status(401).send({ error: 'User not found or inactive' });
        }
        request.authUser = user;
    }
    catch (err) {
        return reply.status(401).send({ error: 'Invalid or expired authentication token' });
    }
}
export async function optionalAuthenticate(request) {
    try {
        const authHeader = request.headers.authorization;
        let token;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
        }
        else if (request.cookies && request.cookies.token) {
            token = request.cookies.token;
        }
        else if (request.query?.token || request.query?.bearer) {
            token = (request.query?.token || request.query?.bearer);
        }
        if (!token)
            return;
        const decoded = request.server.jwt.verify(token);
        const user = await prisma.user.findUnique({
            where: { id: decoded.id },
            select: { id: true, mobile: true, role: true, name: true },
        });
        if (user) {
            request.authUser = user;
        }
    }
    catch { }
}
export function requireRoles(...allowedRoles) {
    return async (request, reply) => {
        if (!request.authUser) {
            await authenticate(request, reply);
        }
        if (!request.authUser)
            return;
        const userRole = request.authUser.role?.toUpperCase();
        const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());
        if (!normalizedAllowed.includes(userRole)) {
            return reply.status(403).send({ success: false, error: 'Forbidden: Insufficient role permissions' });
        }
    };
}
export function requirePermission(permission) {
    return async (request, reply) => {
        if (!request.authUser) {
            await authenticate(request, reply);
        }
        if (!request.authUser)
            return;
        if (!(await hasPermission(request.authUser.role, permission))) {
            return reply.status(403).send({
                success: false,
                error: 'FORBIDDEN',
                message: `Missing required permission: ${permission}`,
            });
        }
    };
}
export function requireAnyPermission(...permissions) {
    return async (request, reply) => {
        if (!request.authUser) {
            await authenticate(request, reply);
        }
        if (!request.authUser)
            return;
        for (const perm of permissions) {
            if (await hasPermission(request.authUser.role, perm)) {
                return;
            }
        }
        return reply.status(403).send({
            success: false,
            error: 'FORBIDDEN',
            message: `Missing one of required permissions: ${permissions.join(', ')}`,
        });
    };
}
