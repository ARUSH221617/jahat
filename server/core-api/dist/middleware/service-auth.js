export function requireServiceAuth(requiredScopes = []) {
    return async (request, reply) => {
        const internalServiceKey = request.headers['x-internal-service-key'];
        const authHeader = request.headers.authorization;
        // Direct Pre-shared Service Key check
        const configuredKey = process.env.INTERNAL_SERVICE_KEY;
        if (!configuredKey) {
            throw new Error('INTERNAL_SERVICE_KEY environment variable is required');
        }
        if (internalServiceKey && internalServiceKey === configuredKey) {
            request.internalService = {
                name: 'master-internal-service',
                scopes: ['*'],
            };
            return;
        }
        // JWT Service Token check
        if (authHeader && authHeader.startsWith('Bearer ')) {
            const token = authHeader.substring(7);
            try {
                const decoded = request.server.jwt.verify(token);
                if (decoded && decoded.service && Array.isArray(decoded.scopes)) {
                    // Check required scopes
                    const hasWildcard = decoded.scopes.includes('*');
                    const hasAllRequired = requiredScopes.every((scope) => decoded.scopes.includes(scope));
                    if (!hasWildcard && !hasAllRequired) {
                        return reply.status(403).send({
                            error: `Forbidden: Service lacks required scopes [${requiredScopes.join(', ')}]`,
                        });
                    }
                    request.internalService = {
                        name: decoded.service,
                        scopes: decoded.scopes,
                    };
                    return;
                }
            }
            catch (err) {
                // Not a valid service JWT, fall through
            }
        }
        return reply.status(401).send({
            error: 'Unauthorized: Valid X-Internal-Service-Key or Scoped Service JWT required',
        });
    };
}
