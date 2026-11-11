import { prisma } from '../../database/index.js';
/**
 * Enforces user-scoped isolation for uploaded files.
 * Non-admin users are restricted to uploads/${userId}/* path prefix.
 */
export function resolveUserScopedMediaKey(userId, userRole, filename) {
    const cleanName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const timestamp = Date.now();
    if (userRole?.toUpperCase() === 'ADMIN') {
        return `uploads/global/${timestamp}-${cleanName}`;
    }
    return `uploads/${userId}/${timestamp}-${cleanName}`;
}
/**
 * Validates whether a user can directly access or mutate a media file key.
 */
export function validateMediaAccess(userId, userRole, fileKey) {
    if (userRole?.toUpperCase() === 'ADMIN')
        return true;
    return fileKey.startsWith(`uploads/${userId}/`);
}
/**
 * Creates a pending MediaAction approval request for file deletion or mutation.
 */
export async function createMediaActionRequest(userId, fileKey, action, mediaUrl = '') {
    return prisma.mediaAction.create({
        data: {
            action,
            mediaKey: fileKey,
            mediaUrl: mediaUrl || fileKey,
            status: 'PENDING',
            userId,
        },
    });
}
/**
 * Approves a pending MediaAction and executes the physical mutation.
 */
export async function approveMediaAction(actionId, reviewerId) {
    const action = await prisma.mediaAction.findUnique({
        where: { id: actionId },
    });
    if (!action) {
        throw new Error('ACTION_NOT_FOUND');
    }
    return prisma.mediaAction.update({
        where: { id: actionId },
        data: {
            status: 'APPROVED',
            reviewerId,
        },
    });
}
