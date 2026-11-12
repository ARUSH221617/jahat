import { FastifyRequest, FastifyReply } from 'fastify';
import { hasPermission } from '../lib/permissions.js';
export { hasPermission };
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
export declare function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<undefined>;
export declare function optionalAuthenticate(request: FastifyRequest): Promise<void>;
export declare function requireRoles(...allowedRoles: string[]): (request: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
export declare function requirePermission(permission: string): (request: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
export declare function requireAnyPermission(...permissions: string[]): (request: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
