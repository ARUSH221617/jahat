import { prisma } from '../../database/index.js';
export const STUDENT_COMMENT_TYPES = [
    'learning',
    'student',
    'course_learning',
    'course_student',
    'lesson',
    'interactive_video',
    'lesson_interactive',
];
export function isStudentCommentType(type) {
    if (!type)
        return false;
    return STUDENT_COMMENT_TYPES.includes(type.toLowerCase());
}
/**
 * Verifies if a user has access to view or post student comments for a course or lesson.
 * Authorized if:
 * 1. User is an ADMIN
 * 2. User is the instructor of the course
 * 3. User has purchased the course (Order status SUCCESS containing the course, product, or bundle)
 */
export async function verifyCourseOrLessonAccess(userId, connectId) {
    if (!userId || !connectId)
        return false;
    // 1. Check if user is an ADMIN
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
    });
    if (user?.role === 'ADMIN') {
        return true;
    }
    // 2. Resolve course from courseId or lessonId
    let course = await prisma.course.findUnique({
        where: { id: connectId },
        select: { id: true, instructorId: true, productId: true },
    });
    if (!course) {
        // Check if connectId is a lesson ID
        const lesson = await prisma.courseLesson.findUnique({
            where: { id: connectId },
            select: {
                isFreePreview: true,
                chapter: {
                    select: {
                        course: {
                            select: { id: true, instructorId: true, productId: true },
                        },
                    },
                },
            },
        });
        if (lesson?.chapter?.course) {
            course = lesson.chapter.course;
            // If free preview lesson, allow guest/student access
            if (lesson.isFreePreview) {
                return true;
            }
        }
    }
    if (!course) {
        // Check if connectId is a chapter ID
        const chapter = await prisma.courseChapter.findUnique({
            where: { id: connectId },
            select: {
                course: {
                    select: { id: true, instructorId: true, productId: true },
                },
            },
        });
        if (chapter?.course) {
            course = chapter.course;
        }
    }
    if (!course) {
        // Check if connectId is a product ID
        course = await prisma.course.findFirst({
            where: { productId: connectId },
            select: { id: true, instructorId: true, productId: true },
        });
    }
    if (!course) {
        return false;
    }
    // Course instructor has full access
    if (course.instructorId === userId) {
        return true;
    }
    // 3. Verify user has a SUCCESS or COMPLETED order containing this course, product, or bundle
    const hasOrder = await prisma.order.findFirst({
        where: {
            userId,
            status: { in: ['SUCCESS', 'COMPLETED'] },
            items: {
                some: {
                    OR: [
                        { productId: course.productId || '' },
                        {
                            product: {
                                courses: { some: { id: course.id } },
                            },
                        },
                        {
                            product: {
                                bundleItems: {
                                    some: {
                                        OR: [
                                            { id: course.productId || '' },
                                            { courses: { some: { id: course.id } } },
                                        ],
                                    },
                                },
                            },
                        },
                    ],
                },
            },
        },
        select: { id: true },
    });
    return Boolean(hasOrder);
}
/**
 * Retrieves like/dislike counts and optional authenticated user vote state for a list of comment IDs.
 */
export async function getBatchCommentVoteStats(commentIds, userId) {
    const result = {};
    if (!commentIds.length)
        return result;
    for (const id of commentIds) {
        result[id] = { likes: 0, dislikes: 0, userVote: null };
    }
    try {
        const votes = await prisma.commentVote.findMany({
            where: { commentId: { in: commentIds } },
            select: { commentId: true, userId: true, type: true },
        });
        for (const v of votes) {
            if (!result[v.commentId])
                continue;
            if (v.type === 'LIKE') {
                result[v.commentId].likes += 1;
            }
            else if (v.type === 'DISLIKE') {
                result[v.commentId].dislikes += 1;
            }
            if (userId && v.userId === userId) {
                result[v.commentId].userVote = v.type;
            }
        }
    }
    catch (err) {
        console.warn('Failed to aggregate comment votes:', err);
    }
    return result;
}
/**
 * Lists comments filtered by type and target entity ID.
 */
export async function listComments(params) {
    const { type, connectId, status = 'APPROVED', page = 1, limit = 50, userId = null, isAdmin = false, } = params;
    const isStudent = isStudentCommentType(type);
    // If student comments are requested, enforce enrollment/purchase check
    if (isStudent && connectId && !isAdmin) {
        if (!userId) {
            throw new Error('AUTH_REQUIRED_FOR_STUDENT_COMMENTS');
        }
        const hasAccess = await verifyCourseOrLessonAccess(userId, connectId);
        if (!hasAccess) {
            throw new Error('ENROLLMENT_REQUIRED');
        }
    }
    const whereClause = {
        parentId: null, // Only top-level comments; replies are included below
    };
    if (status && status !== 'ALL') {
        whereClause.status = status;
    }
    if (connectId) {
        whereClause.connectId = connectId;
    }
    if (type) {
        if (isStudent) {
            whereClause.type = { in: STUDENT_COMMENT_TYPES };
        }
        else {
            whereClause.type = type.toLowerCase();
        }
    }
    const skip = (Number(page) - 1) * Number(limit);
    const [topLevelComments, totalCount] = await Promise.all([
        prisma.comment.findMany({
            where: whereClause,
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        avatar: true,
                        role: true,
                    },
                },
                replies: {
                    where: status === 'ALL' ? {} : { status: 'APPROVED' },
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                avatar: true,
                                role: true,
                            },
                        },
                    },
                    orderBy: { createdAt: 'asc' },
                },
            },
            orderBy: { createdAt: 'desc' },
            skip,
            take: Number(limit),
        }),
        prisma.comment.count({ where: whereClause }),
    ]);
    // Collect all comment IDs (top-level + replies) to aggregate votes
    const allIds = [];
    for (const c of topLevelComments) {
        allIds.push(c.id);
        if (c.replies) {
            for (const r of c.replies) {
                allIds.push(r.id);
            }
        }
    }
    const voteStats = await getBatchCommentVoteStats(allIds, userId);
    // Parse timestampSeconds helper
    const parseTimestampSeconds = (content) => {
        const match = /زمان\s*\[(\d{1,2}):(\d{2})\]/.exec(content);
        if (match) {
            const m = parseInt(match[1], 10) || 0;
            const s = parseInt(match[2], 10) || 0;
            return m * 60 + s;
        }
        return 0;
    };
    const enrichedComments = topLevelComments.map((comment) => {
        const stats = voteStats[comment.id] || { likes: 0, dislikes: 0, userVote: null };
        const tsSec = parseTimestampSeconds(comment.content);
        const replies = (comment.replies || []).map((reply) => {
            const replyStats = voteStats[reply.id] || { likes: 0, dislikes: 0, userVote: null };
            return {
                ...reply,
                likes: replyStats.likes,
                dislikes: replyStats.dislikes,
                userVote: replyStats.userVote,
                isInstructor: reply.user?.role === 'ADMIN' || reply.user?.role === 'SUPER_WRITER',
            };
        });
        return {
            ...comment,
            timestampSeconds: tsSec,
            timestampSec: tsSec,
            likes: stats.likes,
            dislikes: stats.dislikes,
            userVote: stats.userVote,
            isQuestion: true,
            isInstructor: comment.user?.role === 'ADMIN' || comment.user?.role === 'SUPER_WRITER',
            replies,
        };
    });
    return {
        comments: enrichedComments,
        pagination: {
            page: Number(page),
            limit: Number(limit),
            totalCount,
            totalPages: Math.ceil(totalCount / Number(limit)),
        },
    };
}
/**
 * Creates a new comment or reply.
 */
export async function createComment(params) {
    const { userId, content, parentId, rating, timestampSec, userRole = '', } = params;
    let { type, connectId } = params;
    // If replying to an existing comment, inherit type and connectId from parent
    if (parentId) {
        const parentComment = await prisma.comment.findUnique({
            where: { id: parentId },
            select: { id: true, type: true, connectId: true },
        });
        if (parentComment) {
            if (!type)
                type = parentComment.type;
            if (!connectId)
                connectId = parentComment.connectId;
        }
    }
    if (!content || !content.trim()) {
        throw new Error('CONTENT_REQUIRED');
    }
    if (!type || !connectId) {
        throw new Error('TYPE_AND_CONNECT_ID_REQUIRED');
    }
    const normalizedRole = userRole.toUpperCase();
    const isAdmin = normalizedRole === 'ADMIN';
    const isStudent = isStudentCommentType(type);
    // If student comment, verify enrollment
    if (isStudent && !isAdmin) {
        const hasPurchased = await verifyCourseOrLessonAccess(userId, connectId);
        if (!hasPurchased) {
            throw new Error('ENROLLMENT_REQUIRED');
        }
    }
    // Format content with timestamp prefix if provided (e.g. زمان [02:15]: متن پرسش)
    let formattedContent = content.trim();
    if (timestampSec != null && timestampSec >= 0) {
        const m = Math.floor(timestampSec / 60).toString().padStart(2, '0');
        const s = Math.floor(timestampSec % 60).toString().padStart(2, '0');
        if (!formattedContent.startsWith('زمان [')) {
            formattedContent = `زمان [${m}:${s}]: ${formattedContent}`;
        }
    }
    // Auto-approve comments from Admins or verified enrolled students in learning mode
    const status = isAdmin || isStudent ? 'APPROVED' : 'PENDING';
    const newComment = await prisma.comment.create({
        data: {
            content: formattedContent,
            type: isStudent ? (type.toLowerCase() === 'lesson' ? 'lesson' : 'learning') : type.toLowerCase(),
            connectId,
            parentId: parentId || null,
            rating: rating ? Math.max(1, Math.min(5, Number(rating))) : null,
            userId,
            status,
        },
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    avatar: true,
                    role: true,
                },
            },
        },
    });
    return {
        ...newComment,
        timestampSeconds: timestampSec ?? 0,
        timestampSec: timestampSec ?? 0,
        likes: 0,
        dislikes: 0,
        userVote: null,
        isQuestion: true,
        isInstructor: newComment.user?.role === 'ADMIN' || newComment.user?.role === 'SUPER_WRITER',
        replies: [],
    };
}
/**
 * Submits or toggles a vote on a comment.
 */
export async function toggleCommentVote(commentId, userId, voteType = 'LIKE') {
    const comment = await prisma.comment.findUnique({
        where: { id: commentId },
        select: { id: true },
    });
    if (!comment) {
        throw new Error('COMMENT_NOT_FOUND');
    }
    const existingVote = await prisma.commentVote.findUnique({
        where: {
            userId_commentId: {
                userId,
                commentId,
            },
        },
    });
    let newUserVote = null;
    if (existingVote) {
        if (existingVote.type === voteType) {
            // Toggle off
            await prisma.commentVote.delete({
                where: { id: existingVote.id },
            });
            newUserVote = null;
        }
        else {
            // Switch vote
            await prisma.commentVote.update({
                where: { id: existingVote.id },
                data: { type: voteType },
            });
            newUserVote = voteType;
        }
    }
    else {
        // Cast new vote
        await prisma.commentVote.create({
            data: {
                commentId,
                userId,
                type: voteType,
            },
        });
        newUserVote = voteType;
    }
    // Fetch updated aggregated stats
    const stats = await getBatchCommentVoteStats([commentId], userId);
    return {
        ...stats[commentId],
        userVote: newUserVote,
    };
}
/**
 * Admin list comments with search and pagination.
 */
export async function listAdminComments(params) {
    const { page = 1, limit = 20, search = '', type, status } = params;
    const skip = (Number(page) - 1) * Number(limit);
    const where = {};
    if (status && status !== 'ALL') {
        where.status = status;
    }
    if (type) {
        where.type = type;
    }
    if (search && search.trim()) {
        where.OR = [
            { content: { contains: search.trim(), mode: 'insensitive' } },
            { user: { name: { contains: search.trim(), mode: 'insensitive' } } },
        ];
    }
    const [comments, totalCount] = await Promise.all([
        prisma.comment.findMany({
            where,
            skip,
            take: Number(limit),
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        avatar: true,
                        role: true,
                        mobile: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        }),
        prisma.comment.count({ where }),
    ]);
    return {
        comments,
        pagination: {
            page: Number(page),
            limit: Number(limit),
            totalCount,
            totalPages: Math.ceil(totalCount / Number(limit)),
        },
    };
}
/**
 * Admin update comment status, content, or landing visibility.
 */
export async function updateComment(id, data) {
    const updateData = {};
    if (data.status !== undefined)
        updateData.status = data.status;
    if (data.content !== undefined)
        updateData.content = data.content.trim();
    if (data.showOnLanding !== undefined)
        updateData.showOnLanding = data.showOnLanding;
    return prisma.comment.update({
        where: { id },
        data: updateData,
        include: {
            user: {
                select: {
                    id: true,
                    name: true,
                    avatar: true,
                    role: true,
                    mobile: true,
                },
            },
        },
    });
}
/**
 * Admin or author delete comment.
 */
export async function deleteComment(id) {
    return prisma.comment.delete({
        where: { id },
    });
}
