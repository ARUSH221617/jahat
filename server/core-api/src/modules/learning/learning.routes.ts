import { FastifyInstance, FastifyPluginAsync, FastifyReply } from 'fastify';
import {
  authenticate,
  optionalAuthenticate,
  requirePermission,
  requireRoles,
} from '../../middleware/auth.js';
import {
  CheckpointInput,
  LearningError,
  LessonNoteInput,
  LessonNoteUpdateInput,
  createLessonCheckpoint,
  deleteLessonCheckpoint,
  deleteUserNote,
  ensureLessonAccess,
  listLessonCheckpoints,
  listUserNotes,
  saveUserNote,
  updateLessonCheckpoint,
  updateUserNote,
} from './learning.service.js';

const ERROR_STATUS: Record<string, number> = {
  LESSON_NOT_FOUND: 404,
  CHECKPOINT_NOT_FOUND: 404,
  NOTE_NOT_FOUND: 404,
  AUTHENTICATION_REQUIRED: 401,
  ENROLLMENT_REQUIRED: 403,
  INVALID_CHECKPOINT: 400,
  COURSE_REQUIRED: 400,
  LESSON_COURSE_MISMATCH: 400,
  NOTE_CONTENT_REQUIRED: 400,
};

const ERROR_MESSAGES: Record<string, string> = {
  LESSON_NOT_FOUND: 'درس مورد نظر یافت نشد',
  CHECKPOINT_NOT_FOUND: 'ایستگاه تعاملی مورد نظر یافت نشد',
  NOTE_NOT_FOUND: 'یادداشت مورد نظر یافت نشد',
  AUTHENTICATION_REQUIRED: 'برای دسترسی به این محتوا باید وارد حساب کاربری خود شوید',
  ENROLLMENT_REQUIRED: 'برای دسترسی به این محتوا باید در دوره ثبت‌نام کنید',
  INVALID_CHECKPOINT: 'گزینه‌ها و پاسخ صحیح ایستگاه تعاملی معتبر نیست',
  COURSE_REQUIRED: 'شناسه دوره الزامی است',
  LESSON_COURSE_MISMATCH: 'درس انتخاب‌شده به این دوره تعلق ندارد',
  NOTE_CONTENT_REQUIRED: 'متن یادداشت نمی‌تواند خالی باشد',
};

function sendError(reply: FastifyReply, error: unknown) {
  if (error instanceof LearningError) {
    return reply.status(ERROR_STATUS[error.code] ?? 500).send({
      success: false,
      error: error.code,
      message: ERROR_MESSAGES[error.code] ?? error.code,
    });
  }

  const message = error instanceof Error ? error.message : String(error);
  return reply.status(500).send({
    success: false,
    error: 'LEARNING_ERROR',
    message,
  });
}

const lessonParamsSchema = {
  type: 'object',
  required: ['lessonId'],
  properties: { lessonId: { type: 'string' } },
} as const;

const idParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string' } },
} as const;

export const learningRoutes: FastifyPluginAsync = async (
  fastify: FastifyInstance
) => {
  // GET /api/v1/learning/lessons/:lessonId/checkpoints
  fastify.get(
    '/lessons/:lessonId/checkpoints',
    {
      preHandler: [optionalAuthenticate],
      schema: {
        tags: ['Learning'],
        summary: 'List interactive checkpoints for a lesson',
        params: lessonParamsSchema,
      },
    },
    async (request, reply) => {
      const { lessonId } = request.params as { lessonId: string };
      try {
        await ensureLessonAccess(
          lessonId,
          request.authUser?.id,
          request.authUser?.role
        );
        const checkpoints = await listLessonCheckpoints(lessonId);
        return { success: true, checkpoints };
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );

  // POST /api/v1/learning/lessons/:lessonId/checkpoints
  fastify.post(
    '/lessons/:lessonId/checkpoints',
    {
      preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
      schema: {
        tags: ['Learning'],
        summary: 'Create an interactive checkpoint for a lesson',
        params: lessonParamsSchema,
        body: {
          type: 'object',
          required: [
            'timestampSec',
            'title',
            'question',
            'options',
            'correctIndex',
            'explanation',
          ],
          properties: {
            timestampSec: { type: 'number', minimum: 0 },
            title: { type: 'string', minLength: 1 },
            question: { type: 'string', minLength: 1 },
            options: {
              type: 'array',
              minItems: 2,
              items: { type: 'string', minLength: 1 },
            },
            correctIndex: { type: 'integer', minimum: 0 },
            explanation: { type: 'string', minLength: 1 },
            isRequired: { type: 'boolean', default: true },
          },
        },
      },
    },
    async (request, reply) => {
      const { lessonId } = request.params as { lessonId: string };
      try {
        const checkpoint = await createLessonCheckpoint(
          lessonId,
          request.body as CheckpointInput
        );
        return reply.status(201).send({ success: true, checkpoint });
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );

  // PATCH /api/v1/learning/checkpoints/:id
  fastify.patch(
    '/checkpoints/:id',
    {
      preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
      schema: {
        tags: ['Learning'],
        summary: 'Update an interactive checkpoint',
        params: idParamsSchema,
        body: {
          type: 'object',
          properties: {
            timestampSec: { type: 'number', minimum: 0 },
            title: { type: 'string', minLength: 1 },
            question: { type: 'string', minLength: 1 },
            options: {
              type: 'array',
              minItems: 2,
              items: { type: 'string', minLength: 1 },
            },
            correctIndex: { type: 'integer', minimum: 0 },
            explanation: { type: 'string', minLength: 1 },
            isRequired: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      try {
        const checkpoint = await updateLessonCheckpoint(
          id,
          request.body as Partial<CheckpointInput>
        );
        return { success: true, checkpoint };
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );

  // DELETE /api/v1/learning/checkpoints/:id
  fastify.delete(
    '/checkpoints/:id',
    {
      preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('courses.access')],
      schema: {
        tags: ['Learning'],
        summary: 'Delete an interactive checkpoint',
        params: idParamsSchema,
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      try {
        return await deleteLessonCheckpoint(id);
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );

  // GET /api/v1/learning/notes?lessonId=&courseId=
  fastify.get(
    '/notes',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Learning'],
        summary: 'List the authenticated student timestamped notes',
        querystring: {
          type: 'object',
          properties: {
            lessonId: { type: 'string' },
            courseId: { type: 'string' },
          },
        },
      },
    },
    async (request) => {
      const { lessonId, courseId } = request.query as {
        lessonId?: string;
        courseId?: string;
      };
      const notes = await listUserNotes(request.authUser!.id, {
        lessonId,
        courseId,
      });
      return { success: true, notes };
    }
  );

  // POST /api/v1/learning/lessons/:lessonId/notes
  fastify.post(
    '/lessons/:lessonId/notes',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Learning'],
        summary: 'Create or update a student timestamped note',
        params: lessonParamsSchema,
        body: {
          type: 'object',
          required: ['timestampSec', 'content'],
          properties: {
            id: { type: 'string' },
            courseId: { type: 'string' },
            timestampSec: { type: 'number', minimum: 0 },
            content: { type: 'string', minLength: 1 },
          },
        },
      },
    },
    async (request, reply) => {
      const { lessonId } = request.params as { lessonId: string };
      try {
        const note = await saveUserNote(
          request.authUser!.id,
          lessonId,
          request.body as LessonNoteInput,
          request.authUser?.role
        );
        return reply.status(201).send({ success: true, note });
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );

  // PATCH /api/v1/learning/notes/:id
  fastify.patch(
    '/notes/:id',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Learning'],
        summary: 'Update a student timestamped note',
        params: idParamsSchema,
        body: {
          type: 'object',
          properties: {
            timestampSec: { type: 'number', minimum: 0 },
            content: { type: 'string', minLength: 1 },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      try {
        const note = await updateUserNote(
          request.authUser!.id,
          id,
          request.body as LessonNoteUpdateInput
        );
        return { success: true, note };
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );

  // DELETE /api/v1/learning/notes/:id
  fastify.delete(
    '/notes/:id',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Learning'],
        summary: 'Delete a student timestamped note',
        params: idParamsSchema,
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      try {
        return await deleteUserNote(request.authUser!.id, id);
      } catch (error) {
        return sendError(reply, error);
      }
    }
  );
};
