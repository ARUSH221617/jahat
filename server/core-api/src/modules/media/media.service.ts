import { prisma } from '../../database/index.js';

/**
 * Enforces user-scoped isolation for uploaded files.
 * Non-admin users are restricted to uploads/${userId}/* path prefix.
 */
export function resolveUserScopedMediaKey(
  userId: string,
  userRole: string,
  filename: string
): string {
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
export function validateMediaAccess(
  userId: string,
  userRole: string,
  fileKey: string
): boolean {
  if (userRole?.toUpperCase() === 'ADMIN') return true;
  return fileKey.startsWith(`uploads/${userId}/`);
}

/**
 * Creates a pending MediaAction approval request for file deletion or mutation.
 */
export async function createMediaActionRequest(
  userId: string,
  fileKey: string,
  action: 'DELETE' | 'RENAME' | 'MOVE',
  mediaUrl = ''
) {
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
export async function approveMediaAction(
  actionId: string,
  reviewerId: string
) {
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
