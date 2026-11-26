import { prisma } from '../database/index.js';
import { hasPermission } from '../lib/permissions.js';
export { hasPermission };
export async function authenticate(request, reply) {
    try {
        const internalKey = request.headers['x-internal-service-key'];
        const configuredServiceKey = process.env.INTERNAL_SERVICE_KEY;
        const isInternalService = Boolean(internalKey && configuredServiceKey && internalKey === configuredServiceKey);
        if (isInternalService) {
            request.internalService = {
                name: 'master-internal-service',
                scopes: ['*'],
            };
        }
        const authHeader = request.headers.authorization;
        let token;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
        }
        else if (request.cookies && request.cookies.token) {
            token = request.cookies.token;
        }
        else if (request.headers.accept?.includes('text/event-stream')) {
            // Query token strictly permitted for Server-Sent Events (SSE) connections
            const qToken = request.query?.token || request.query?.bearer;
            if (typeof qToken === 'string') {
                token = qToken;
            }
        }
        // 1. If a user token is provided, always verify the token and authenticate the specific user
        if (token) {
            const decoded = request.server.jwt.verify(token);
            // Validate that session has not been revoked
            const session = await prisma.deviceSession.findUnique({
                where: { sessionToken: token },
            });
            if (!session || session.expiresAt < new Date()) {
                return reply.status(401).send({ error: 'Session has been revoked or expired' });
            }
            const user = await prisma.user.findUnique({
                where: { id: decoded.id },
                select: { id: true, mobile: true, role: true, name: true },
            });
            if (!user) {
                return reply.status(401).send({ error: 'User not found or inactive' });
            }
            request.authUser = user;
            return;
        }
        // 2. If no user token, but authenticated via valid internal service key
        if (isInternalService) {
            const forwardedUserId = request.headers['x-user-id'];
            const forwardedRole = request.headers['x-user-role'];
            const forwardedMobile = request.headers['x-user-mobile'] || '09000000000';
            const forwardedName = request.headers['x-user-name'];
            let decodedName = undefined;
            if (forwardedName) {
                try {
                    decodedName = decodeURIComponent(forwardedName);
                }
                catch {
                    decodedName = forwardedName;
                }
            }
            if (forwardedUserId) {
                const existingUser = await prisma.user.findUnique({
                    where: { id: forwardedUserId },
                    select: { id: true, mobile: true, role: true, name: true },
                });
                if (existingUser) {
                    request.authUser = existingUser;
                    return;
                }
            }
            request.authUser = {
                id: forwardedUserId || 'internal-service',
                mobile: forwardedMobile,
                role: forwardedRole || 'ADMIN',
                name: decodedName || 'Internal System Service',
            };
            return;
        }
        return reply.status(401).send({ error: 'Authentication token required' });
    }
    catch (err) {
        return reply.status(401).send({ error: 'Invalid or expired authentication token' });
    }
}
export async function optionalAuthenticate(request) {
    try {
        const internalKey = request.headers['x-internal-service-key'];
        const configuredServiceKey = process.env.INTERNAL_SERVICE_KEY;
        const isInternalService = Boolean(internalKey && configuredServiceKey && internalKey === configuredServiceKey);
        if (isInternalService) {
            request.internalService = {
                name: 'master-internal-service',
                scopes: ['*'],
            };
        }
        const authHeader = request.headers.authorization;
        let token;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
        }
        else if (request.cookies && request.cookies.token) {
            token = request.cookies.token;
        }
        else if (request.headers.accept?.includes('text/event-stream')) {
            const qToken = request.query?.token || request.query?.bearer;
            if (typeof qToken === 'string') {
                token = qToken;
            }
        }
        // 1. If user token provided, verify it
        if (token) {
            const decoded = request.server.jwt.verify(token);
            const session = await prisma.deviceSession.findUnique({
                where: { sessionToken: token },
            });
            if (!session || session.expiresAt < new Date()) {
                return;
            }
            const user = await prisma.user.findUnique({
                where: { id: decoded.id },
                select: { id: true, mobile: true, role: true, name: true },
            });
            if (user) {
                request.authUser = user;
            }
            return;
        }
        // 2. If no user token, but authenticated via valid internal service key
        if (isInternalService) {
            const forwardedUserId = request.headers['x-user-id'];
            const forwardedRole = request.headers['x-user-role'];
            const forwardedMobile = request.headers['x-user-mobile'] || '09000000000';
            const forwardedName = request.headers['x-user-name'];
            let decodedName = undefined;
            if (forwardedName) {
                try {
                    decodedName = decodeURIComponent(forwardedName);
                }
                catch {
                    decodedName = forwardedName;
                }
            }
            if (forwardedUserId) {
                const existingUser = await prisma.user.findUnique({
                    where: { id: forwardedUserId },
                    select: { id: true, mobile: true, role: true, name: true },
                });
                if (existingUser) {
                    request.authUser = existingUser;
                    return;
                }
            }
            request.authUser = {
                id: forwardedUserId || 'internal-service',
                mobile: forwardedMobile,
                role: forwardedRole || 'ADMIN',
                name: decodedName || 'Internal System Service',
            };
            return;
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
