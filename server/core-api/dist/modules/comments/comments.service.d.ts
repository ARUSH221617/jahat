export declare const STUDENT_COMMENT_TYPES: string[];
export declare function isStudentCommentType(type: string | null | undefined): boolean;
/**
 * Verifies if a user has access to view or post student comments for a course or lesson.
 * Authorized if:
 * 1. User is an ADMIN
 * 2. User is the instructor of the course
 * 3. User has purchased the course (Order status SUCCESS containing the course, product, or bundle)
 */
export declare function verifyCourseOrLessonAccess(userId: string, connectId: string): Promise<boolean>;
/**
 * Retrieves like/dislike counts and optional authenticated user vote state for a list of comment IDs.
 */
export declare function getBatchCommentVoteStats(commentIds: string[], userId?: string | null): Promise<Record<string, {
    likes: number;
    dislikes: number;
    userVote: 'LIKE' | 'DISLIKE' | null;
}>>;
export interface ListCommentsParams {
    type?: string;
    connectId?: string;
    status?: string;
    page?: number;
    limit?: number;
    userId?: string | null;
    isAdmin?: boolean;
}
/**
 * Lists comments filtered by type and target entity ID.
 */
export declare function listComments(params: ListCommentsParams): Promise<{
    comments: {
        timestampSeconds: number;
        timestampSec: number;
        likes: number;
        dislikes: number;
        userVote: "LIKE" | "DISLIKE" | null;
        isQuestion: boolean;
        isInstructor: boolean;
        replies: {
            likes: number;
            dislikes: number;
            userVote: "LIKE" | "DISLIKE" | null;
            isInstructor: boolean;
            user: {
                id: string;
                name: string | null;
                avatar: string | null;
                role: import("@prisma/client").$Enums.UserRole;
            };
            id: string;
            createdAt: Date;
            updatedAt: Date;
            userId: string;
            content: string;
            status: string;
            type: string;
            parentId: string | null;
            connectId: string;
            rating: number | null;
            showOnLanding: boolean;
        }[];
        user: {
            id: string;
            name: string | null;
            avatar: string | null;
            role: import("@prisma/client").$Enums.UserRole;
        };
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        content: string;
        status: string;
        type: string;
        parentId: string | null;
        connectId: string;
        rating: number | null;
        showOnLanding: boolean;
    }[];
    pagination: {
        page: number;
        limit: number;
        totalCount: number;
        totalPages: number;
    };
}>;
export interface CreateCommentParams {
    userId: string;
    content: string;
    type: string;
    connectId: string;
    parentId?: string | null;
    rating?: number | null;
    timestampSec?: number | null;
    userRole?: string;
}
/**
 * Creates a new comment or reply.
 */
export declare function createComment(params: CreateCommentParams): Promise<{
    timestampSeconds: number;
    timestampSec: number;
    likes: number;
    dislikes: number;
    userVote: null;
    isQuestion: boolean;
    isInstructor: boolean;
    replies: never[];
    user: {
        id: string;
        name: string | null;
        avatar: string | null;
        role: import("@prisma/client").$Enums.UserRole;
    };
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    content: string;
    status: string;
    type: string;
    parentId: string | null;
    connectId: string;
    rating: number | null;
    showOnLanding: boolean;
}>;
/**
 * Submits or toggles a vote on a comment.
 */
export declare function toggleCommentVote(commentId: string, userId: string, voteType?: 'LIKE' | 'DISLIKE'): Promise<{
    userVote: "LIKE" | "DISLIKE" | null;
    likes: number;
    dislikes: number;
}>;
/**
 * Admin list comments with search and pagination.
 */
export declare function listAdminComments(params: {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    status?: string;
}): Promise<{
    comments: ({
        user: {
            id: string;
            mobile: string;
            name: string | null;
            avatar: string | null;
            role: import("@prisma/client").$Enums.UserRole;
        };
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        userId: string;
        content: string;
        status: string;
        type: string;
        parentId: string | null;
        connectId: string;
        rating: number | null;
        showOnLanding: boolean;
    })[];
    pagination: {
        page: number;
        limit: number;
        totalCount: number;
        totalPages: number;
    };
}>;
/**
 * Admin update comment status, content, or landing visibility.
 */
export declare function updateComment(id: string, data: {
    status?: string;
    content?: string;
    showOnLanding?: boolean;
}): Promise<{
    user: {
        id: string;
        mobile: string;
        name: string | null;
        avatar: string | null;
        role: import("@prisma/client").$Enums.UserRole;
    };
} & {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    content: string;
    status: string;
    type: string;
    parentId: string | null;
    connectId: string;
    rating: number | null;
    showOnLanding: boolean;
}>;
/**
 * Admin or author delete comment.
 */
export declare function deleteComment(id: string): Promise<{
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    content: string;
    status: string;
    type: string;
    parentId: string | null;
    connectId: string;
    rating: number | null;
    showOnLanding: boolean;
}>;
