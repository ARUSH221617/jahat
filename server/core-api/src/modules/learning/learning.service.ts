import { prisma } from '../../database/index.js';
import { isAdminRole, userHasCourseAccess } from '../../lib/course-access.js';

export type LearningErrorCode =
  | 'LESSON_NOT_FOUND'
  | 'AUTHENTICATION_REQUIRED'
  | 'ENROLLMENT_REQUIRED'
  | 'CHECKPOINT_NOT_FOUND'
  | 'NOTE_NOT_FOUND'
  | 'INVALID_CHECKPOINT'
  | 'COURSE_REQUIRED'
  | 'LESSON_COURSE_MISMATCH'
  | 'NOTE_CONTENT_REQUIRED';

export class LearningError extends Error {
  constructor(public readonly code: LearningErrorCode) {
    super(code);
    this.name = 'LearningError';
  }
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

async function resolveLessonContext(lessonId: string): Promise<LessonContext> {
  const lesson = await prisma.courseLesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      isFreePreview: true,
      chapter: {
        select: {
          course: {
            select: {
              id: true,
              product: { select: { price: true } },
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    throw new LearningError('LESSON_NOT_FOUND');
  }

  const isFreeCourse = lesson.chapter?.course?.product?.price === 0;
  return {
    id: lesson.id,
    courseId: lesson.chapter?.course?.id ?? null,
    isFree: lesson.isFreePreview || isFreeCourse,
  };
}

/**
 * Enforces the platform access policy: free previews and free courses are open,
 * ADMIN bypasses ownership, and every other role needs a paid enrollment.
 */
export async function ensureLessonAccess(
  lessonId: string,
  userId?: string,
  role?: string
): Promise<LessonContext> {
  const lesson = await resolveLessonContext(lessonId);
  if (lesson.isFree) return lesson;

  if (!userId) {
    throw new LearningError('AUTHENTICATION_REQUIRED');
  }

  if (isAdminRole(role)) return lesson;

  const hasAccess = lesson.courseId
    ? await userHasCourseAccess(userId, lesson.courseId)
    : false;

  if (!hasAccess) {
    throw new LearningError('ENROLLMENT_REQUIRED');
  }

  return lesson;
}

// ---------------------------------------------------------------------------
// Interactive checkpoints
// ---------------------------------------------------------------------------

export function listLessonCheckpoints(lessonId: string) {
  return prisma.interactiveCheckpoint.findMany({
    where: { lessonId },
    orderBy: { timestampSec: 'asc' },
  });
}

export async function createLessonCheckpoint(
  lessonId: string,
  input: CheckpointInput
) {
  const lesson = await prisma.courseLesson.findUnique({
    where: { id: lessonId },
    select: { id: true },
  });
  if (!lesson) {
    throw new LearningError('LESSON_NOT_FOUND');
  }

  assertCheckpointOptions(input.options, input.correctIndex);

  return prisma.interactiveCheckpoint.create({
    data: {
      lessonId,
      timestampSec: input.timestampSec,
      title: input.title,
      question: input.question,
      options: input.options,
      correctIndex: input.correctIndex,
      explanation: input.explanation,
      isRequired: input.isRequired ?? true,
    },
  });
}

export async function updateLessonCheckpoint(
  id: string,
  input: Partial<CheckpointInput>
) {
  const existing = await prisma.interactiveCheckpoint.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new LearningError('CHECKPOINT_NOT_FOUND');
  }

  const options = input.options ?? toOptionList(existing.options);
  const correctIndex = input.correctIndex ?? existing.correctIndex;
  assertCheckpointOptions(options, correctIndex);

  return prisma.interactiveCheckpoint.update({
    where: { id },
    data: {
      timestampSec: input.timestampSec ?? existing.timestampSec,
      title: input.title ?? existing.title,
      question: input.question ?? existing.question,
      options,
      correctIndex,
      explanation: input.explanation ?? existing.explanation,
      isRequired: input.isRequired ?? existing.isRequired,
    },
  });
}

export async function deleteLessonCheckpoint(id: string) {
  const existing = await prisma.interactiveCheckpoint.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    throw new LearningError('CHECKPOINT_NOT_FOUND');
  }

  await prisma.interactiveCheckpoint.delete({ where: { id } });
  return { success: true };
}

// ---------------------------------------------------------------------------
// Student lesson notes
// ---------------------------------------------------------------------------

export function listUserNotes(
  userId: string,
  filters: { lessonId?: string; courseId?: string } = {}
) {
  return prisma.lessonNote.findMany({
    where: {
      userId,
      ...(filters.lessonId ? { lessonId: filters.lessonId } : {}),
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
    },
    orderBy: { timestampSec: 'asc' },
  });
}

export async function saveUserNote(
  userId: string,
  lessonId: string,
  input: LessonNoteInput,
  role?: string
) {
  const content = input.content?.trim();
  if (!content) {
    throw new LearningError('NOTE_CONTENT_REQUIRED');
  }

  const lesson = await ensureLessonAccess(lessonId, userId, role);

  if (input.courseId && lesson.courseId && input.courseId !== lesson.courseId) {
    throw new LearningError('LESSON_COURSE_MISMATCH');
  }

  const courseId = lesson.courseId ?? input.courseId;
  if (!courseId) {
    throw new LearningError('COURSE_REQUIRED');
  }

  if (input.id) {
    const existing = await prisma.lessonNote.findUnique({
      where: { id: input.id },
    });
    if (!existing || existing.userId !== userId) {
      throw new LearningError('NOTE_NOT_FOUND');
    }
    if (existing.lessonId !== lessonId) {
      throw new LearningError('LESSON_COURSE_MISMATCH');
    }

    return prisma.lessonNote.update({
      where: { id: existing.id },
      data: {
        courseId,
        timestampSec: input.timestampSec,
        content,
      },
    });
  }

  return prisma.lessonNote.create({
    data: {
      userId,
      lessonId,
      courseId,
      timestampSec: input.timestampSec,
      content,
    },
  });
}

export async function updateUserNote(
  userId: string,
  noteId: string,
  input: LessonNoteUpdateInput
) {
  const existing = await prisma.lessonNote.findUnique({
    where: { id: noteId },
  });
  if (!existing || existing.userId !== userId) {
    throw new LearningError('NOTE_NOT_FOUND');
  }

  let content = existing.content;
  if (input.content !== undefined) {
    const trimmed = input.content.trim();
    if (!trimmed) {
      throw new LearningError('NOTE_CONTENT_REQUIRED');
    }
    content = trimmed;
  }

  return prisma.lessonNote.update({
    where: { id: existing.id },
    data: {
      timestampSec: input.timestampSec ?? existing.timestampSec,
      content,
    },
  });
}

export async function deleteUserNote(userId: string, noteId: string) {
  const existing = await prisma.lessonNote.findUnique({
    where: { id: noteId },
    select: { id: true, userId: true },
  });
  if (!existing || existing.userId !== userId) {
    throw new LearningError('NOTE_NOT_FOUND');
  }

  await prisma.lessonNote.delete({ where: { id: noteId } });
  return { success: true };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toOptionList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((option) => String(option));
}

function assertCheckpointOptions(options: string[], correctIndex: number) {
  const isInvalid =
    !Array.isArray(options) ||
    options.length < 2 ||
    options.some((option) => typeof option !== 'string' || !option.trim()) ||
    !Number.isInteger(correctIndex) ||
    correctIndex < 0 ||
    correctIndex >= options.length;

  if (isInvalid) {
    throw new LearningError('INVALID_CHECKPOINT');
  }
}
