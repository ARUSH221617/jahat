/**
 * Enforces user-scoped isolation for uploaded files.
 * Non-admin users are restricted to uploads/${userId}/* path prefix.
 */
export declare function resolveUserScopedMediaKey(userId: string, userRole: string, filename: string): string;
/**
 * Validates whether a user can directly access or mutate a media file key.
 */
export declare function validateMediaAccess(userId: string, userRole: string, fileKey: string): boolean;
/**
 * Creates a pending MediaAction approval request for file deletion or mutation.
 */
export declare function createMediaActionRequest(userId: string, fileKey: string, action: 'DELETE' | 'RENAME' | 'MOVE', mediaUrl?: string): Promise<{
    data: import("@prisma/client/runtime/library").JsonValue | null;
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    mediaKey: string | null;
    status: string;
    mediaUrl: string;
    action: string;
    reason: string | null;
    reviewNote: string | null;
    reviewerId: string | null;
}>;
/**
 * Approves a pending MediaAction and executes the physical mutation.
 */
export declare function approveMediaAction(actionId: string, reviewerId: string): Promise<{
    data: import("@prisma/client/runtime/library").JsonValue | null;
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    mediaKey: string | null;
    status: string;
    mediaUrl: string;
    action: string;
    reason: string | null;
    reviewNote: string | null;
    reviewerId: string | null;
}>;
