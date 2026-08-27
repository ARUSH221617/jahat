import { FastifyRequest, FastifyReply } from 'fastify';
export interface InternalServiceTokenPayload {
    service: string;
    scopes: string[];
}
export declare function requireServiceAuth(requiredScopes?: string[]): (request: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
