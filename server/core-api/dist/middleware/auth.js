import { prisma } from '../database/index.js';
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
        await authenticate(request, reply);
        if (!request.authUser)
            return;
        const userRole = request.authUser.role?.toUpperCase();
        const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());
        if (!normalizedAllowed.includes(userRole)) {
            return reply.status(403).send({ success: false, error: 'Forbidden: Insufficient role permissions' });
        }
    };
}
const DEFAULT_ROLE_PERMISSIONS = {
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
export function hasPermission(role, permission) {
    const normalizedRole = role?.toUpperCase();
    if (normalizedRole === 'ADMIN')
        return true;
    const permissions = DEFAULT_ROLE_PERMISSIONS[normalizedRole];
    if (!permissions)
        return false;
    if (permissions['*'])
        return true;
    return !!permissions[permission];
}
export function requirePermission(permission) {
    return async (request, reply) => {
        await authenticate(request, reply);
        if (!request.authUser)
            return;
        if (!hasPermission(request.authUser.role, permission)) {
            return reply.status(403).send({
                success: false,
                error: 'FORBIDDEN',
                message: `Missing required permission: ${permission}`,
            });
        }
    };
}
