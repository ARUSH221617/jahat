export type LearningErrorCode = 'LESSON_NOT_FOUND' | 'AUTHENTICATION_REQUIRED' | 'ENROLLMENT_REQUIRED' | 'CHECKPOINT_NOT_FOUND' | 'NOTE_NOT_FOUND' | 'INVALID_CHECKPOINT' | 'COURSE_REQUIRED' | 'LESSON_COURSE_MISMATCH' | 'NOTE_CONTENT_REQUIRED';
export declare class LearningError extends Error {
    readonly code: LearningErrorCode;
    constructor(code: LearningErrorCode);
}
export interface CheckpointInput {
    timestampSec: number;
    title: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    isRequired?: boolean;
}
export interface LessonNoteInput {
    id?: string;
    courseId?: string;
    timestampSec: number;
    content: string;
}
export interface LessonNoteUpdateInput {
    timestampSec?: number;
    content?: string;
}
interface LessonContext {
    id: string;
    courseId: string | null;
    isFree: boolean;
}
/**
 * Enforces the platform access policy: free previews and free courses are open,
 * ADMIN bypasses ownership, and every other role needs a paid enrollment.
 */
export declare function ensureLessonAccess(lessonId: string, userId?: string, role?: string): Promise<LessonContext>;
export declare function listLessonCheckpoints(lessonId: string): import("@prisma/client").Prisma.PrismaPromise<{
    id: string;
    options: import("@prisma/client/runtime/library").JsonValue;
    title: string;
    lessonId: string;
    isRequired: boolean;
    timestampSec: number;
    question: string;
    explanation: string;
    correctIndex: number;
}[]>;
export declare function createLessonCheckpoint(lessonId: string, input: CheckpointInput): Promise<{
    id: string;
    options: import("@prisma/client/runtime/library").JsonValue;
    title: string;
    lessonId: string;
    isRequired: boolean;
    timestampSec: number;
    question: string;
    explanation: string;
    correctIndex: number;
}>;
export declare function updateLessonCheckpoint(id: string, input: Partial<CheckpointInput>): Promise<{
    id: string;
    options: import("@prisma/client/runtime/library").JsonValue;
    title: string;
    lessonId: string;
    isRequired: boolean;
    timestampSec: number;
    question: string;
    explanation: string;
    correctIndex: number;
}>;
export declare function deleteLessonCheckpoint(id: string): Promise<{
    success: boolean;
}>;
export declare function listUserNotes(userId: string, filters?: {
    lessonId?: string;
    courseId?: string;
}): import("@prisma/client").Prisma.PrismaPromise<{
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    content: string;
    courseId: string;
    lessonId: string;
    timestampSec: number;
}[]>;
export declare function saveUserNote(userId: string, lessonId: string, input: LessonNoteInput, role?: string): Promise<{
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    content: string;
    courseId: string;
    lessonId: string;
    timestampSec: number;
}>;
export declare function updateUserNote(userId: string, noteId: string, input: LessonNoteUpdateInput): Promise<{
    id: string;
    createdAt: Date;
    updatedAt: Date;
    userId: string;
    content: string;
    courseId: string;
    lessonId: string;
    timestampSec: number;
}>;
export declare function deleteUserNote(userId: string, noteId: string): Promise<{
    success: boolean;
}>;
export {};
