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
export function requireRoles(...allowedRoles) {
    return async (request, reply) => {
        await authenticate(request, reply);
        if (!request.authUser)
            return;
        const userRole = request.authUser.role?.toUpperCase();
        const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());
        if (!normalizedAllowed.includes(userRole)) {
            return reply.status(403).send({ error: 'Forbidden: Insufficient role permissions' });
        }
    };
}
