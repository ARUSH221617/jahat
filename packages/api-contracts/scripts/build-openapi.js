import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Helper for standard error responses
const errorResponses = {
  400: {
    description: 'Bad Request - Validation failure or malformed payload',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  },
  401: {
    description: 'Unauthorized - Missing or invalid authentication token',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  },
  403: {
    description: 'Forbidden - User does not have sufficient role or permission',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  },
  404: {
    description: 'Not Found - The requested resource was not found',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  },
  500: {
    description: 'Internal Server Error - Unexpected server exception',
    content: {
      'application/json': {
        schema: { $ref: '#/components/schemas/ErrorResponse' },
      },
    },
  },
};

const jsonContent = (schemaRef) => ({
  'application/json': {
    schema: { $ref: schemaRef },
  },
});

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Jahat Platform Core & AI API',
    description: 'Comprehensive, authoritative OpenAPI specification for the Jahat Educational Platform, including LMS course catalogs, gamified visual roadmaps, boss battle exams, AI multi-agent content planning, media transcoding, and e-commerce checkout.',
    version: '2.0.0',
    contact: {
      name: 'Jahat Engineering Team',
      email: 'dev@jahat.ir',
      url: 'https://jahat.ir',
    },
    license: {
      name: 'Proprietary',
      url: 'https://jahat.ir/terms',
    },
  },
  servers: [
    {
      url: 'http://localhost:3001',
      description: 'Local Core API Development Server',
    },
    {
      url: 'http://localhost:3002',
      description: 'Local AI Service Development Server',
    },
    {
      url: 'https://api.jahat.ir',
      description: 'Production API Gateway',
    },
    {
      url: 'https://staging-api.jahat.ir',
      description: 'Staging API Environment',
    },
  ],
  tags: [
    { name: 'Auth', description: 'User authentication, OTP verification, session and token rotation' },
    { name: 'Users', description: 'User profile management, trusted device sessions, and admin RBAC' },
    { name: 'Courses', description: 'Course management, curriculum builder, chapters, lessons, and enrollment' },
    { name: 'Roadmap', description: 'Interactive course learning roadmaps, gamified canvas nodes, and skill trees' },
    { name: 'Exams', description: 'Quizzes, chapter exams, boss battle encounters, submissions, and scoring' },
    { name: 'Posts', description: 'Blog publishing engine, MDX content, categories, tags, and editorial workflow' },
    { name: 'AI Studio', description: 'Multi-agent autonomous blog planner, generation runs, steps, and quality evaluations' },
    { name: 'AI Service', description: 'Synchronous AI streaming tutor chat, RAG search, quiz generator, and exam diagnostic analyzer' },
    { name: 'Media', description: 'Presigned S3 upload URLs, video metadata, HLS transcoding webhooks, and review workflows' },
    { name: 'Orders & Payments', description: 'Order creation, coupons, and ZarinPal payment gateway verification' },
    { name: 'Certificates', description: 'Student course completion certificates and public cryptographic verification' },
    { name: 'Comments', description: 'Interactive discussions, reviews, and moderation' },
    { name: 'Analytics', description: 'Student video watch telemetry, course completion statistics, and admin KPIs' },
    { name: 'Settings', description: 'Global institute settings, AI model routing matrix, and Model Context Protocol (MCP) servers' },
    { name: 'Notifications', description: 'User notifications, announcements, and Web Push subscriptions' },
    { name: 'Remedial', description: 'AI-driven remedial learning, topic mastery diagnostics, and reassessments' },
    { name: 'Chat', description: 'Real-time student and mentor messaging, classroom chat rooms, and voice/media notes' },
    { name: 'Gamification', description: 'Student XP progression, skill tree unlocks, leaderboards, and virtual pet companion' },
    { name: 'Sync', description: 'Offline data synchronization, batch telemetry uploads, and sync state tracking' },
    { name: 'Health', description: 'Service liveness, database connectivity, and pgvector readiness checks' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Standard JSON Web Token (JWT) provided in Authorization header: Bearer <token>',
      },
      internalKeyAuth: {
        type: 'apiKey',
        name: 'X-Internal-Service-Key',
        in: 'header',
        description: 'Pre-shared HMAC key or service token for inter-service communication (e.g. Core API <-> AI Service)',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'token',
        description: 'HTTP-only session cookie containing the JWT authentication token',
      },
    },
    schemas: {
      // ----------------------------------------------------
      // ENUMS
      // ----------------------------------------------------
      UserRole: {
        type: 'string',
        enum: ['USER', 'WRITER', 'SUPER_WRITER', 'ADMIN', 'AGENT'],
        description: 'User access role within the Jahat platform RBAC matrix',
      },
      VideoStatus: {
        type: 'string',
        enum: ['DRAFT', 'UPLOADING', 'QUEUED', 'PROCESSING', 'READY', 'FAILED'],
        description: 'HLS Video transcoding lifecycle status',
      },
      ExamType: {
        type: 'string',
        enum: ['MINI_EXAM', 'CHAPTER_EXAM', 'BOSS_BATTLE', 'FINAL_EXAM'],
        description: 'Classification of assessment',
      },
      ExamDifficulty: {
        type: 'string',
        enum: ['EASY', 'MEDIUM', 'HARD'],
        description: 'Assessment difficulty level',
      },
      PredefinedBossType: {
        type: 'string',
        enum: ['MATH_GOLEM', 'SHADOW_ALGEBRA', 'VECTOR_DRAGON', 'CHRONO_TITAN', 'LOGIC_BEAST'],
        description: 'Predefined boss encounter characters for gamified assessments',
      },
      QuestionType: {
        type: 'string',
        enum: ['TRUE_FALSE', 'MULTIPLE_CHOICE', 'SHORT_ANSWER', 'DESCRIPTIVE'],
        description: 'Exam question format',
      },
      SubmissionType: {
        type: 'string',
        enum: ['IN_APP_INPUT', 'PAPER_UPLOAD'],
        description: 'Student submission format',
      },
      SubmissionStatus: {
        type: 'string',
        enum: ['PENDING_REVIEW', 'AUTO_GRADED', 'GRADED'],
        description: 'Evaluation state of an exam submission',
      },
      RoadmapNodeType: {
        type: 'string',
        enum: ['VIDEO_LESSON', 'READING_LESSON', 'MINI_EXAM', 'BOSS_BATTLE', 'FINAL_EXAM', 'CONSULTATION', 'TASK'],
        description: 'Node type on the visual roadmap canvas',
      },
      NodeUnlockType: {
        type: 'string',
        enum: ['PREVIOUS_COMPLETED', 'MIN_SCORE', 'STARS_COUNT', 'MANUAL_BY_ADMIN'],
        description: 'Condition required to unlock a roadmap node',
      },
      NodeProgressStatus: {
        type: 'string',
        enum: ['LOCKED', 'AVAILABLE', 'IN_PROGRESS', 'COMPLETED', 'FAILED'],
        description: 'Student progression state on an individual roadmap node',
      },
      PostStatus: {
        type: 'string',
        enum: ['DRAFT', 'PREVIEW', 'PUBLISHED'],
        description: 'Publication status of a blog article',
      },
      OrderStatus: {
        type: 'string',
        enum: ['PENDING', 'COMPLETED', 'CANCELLED', 'FAILED'],
        description: 'Payment and fulfillment status of an order',
      },
      WorkflowActionStatus: {
        type: 'string',
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        description: 'Editorial approval status for content and media actions',
      },
      GenerationRunStatus: {
        type: 'string',
        enum: ['QUEUED', 'RUNNING', 'WAITING_REVIEW', 'SUCCEEDED', 'FAILED', 'CANCELLED'],
        description: 'Status of autonomous multi-agent content generation run',
      },
      GenerationStepStatus: {
        type: 'string',
        enum: ['PENDING', 'RUNNING', 'RETRYING', 'SUCCEEDED', 'FAILED', 'SKIPPED', 'CANCELLED'],
        description: 'Status of an individual multi-agent generation step',
      },

      MasteryLevel: {
        type: 'string',
        enum: ['MASTERED', 'NEEDS_PRACTICE', 'CRITICAL_WEAKNESS'],
        description: 'Student mastery level for a specific educational concept or topic',
      },
      RemedialActionType: {
        type: 'string',
        enum: [
          'WATCH_VIDEO_SEGMENT',
          'READ_BOOK_PAGE',
          'SOLVE_PRACTICE_QUESTIONS',
          'ASK_TUTOR',
          'MICRO_LESSON',
          'SCHEDULE_SESSION',
          'REASSESSMENT_QUIZ',
        ],
        description: 'Action type prescribed by AI remedial tutor to resolve conceptual weaknesses',
      },
      ChatRoomType: {
        type: 'string',
        enum: ['DIRECT', 'GROUP', 'CHANNEL', 'SUPPORT'],
        description: 'Type of messaging room or discussion channel',
      },
      ChatMessageType: {
        type: 'string',
        enum: ['TEXT', 'IMAGE', 'VIDEO', 'AUDIO', 'VOICE', 'DOCUMENT'],
        description: 'Format and payload type of chat message',
      },
      ChatMessageStatus: {
        type: 'string',
        enum: ['PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED'],
        description: 'Message delivery and acknowledgment state',
      },
      PetEvolutionStage: {
        type: 'string',
        enum: ['EGG', 'INFANT', 'TEEN', 'MASTER'],
        description: 'Growth and evolution stage of student virtual pet companion',
      },
      PetMood: {
        type: 'string',
        enum: ['HAPPY', 'SLEEPY', 'HUNGRY', 'STUDYING'],
        description: 'Emotional and activity mood of student pet companion',
      },
      PetAction: {
        type: 'string',
        enum: ['FEED', 'TRAIN', 'SLEEP', 'MOOD', 'CUSTOMIZE', 'PET', 'INTERACT'],
        description: 'Interaction action performed on student pet companion',
      },
      LeagueTier: {
        type: 'string',
        enum: ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'MASTER'],
        description: 'Weekly student competitive leaderboard tier',
      },

      // ----------------------------------------------------
      // COMMON & UTILITY SCHEMAS
      // ----------------------------------------------------
      ErrorResponse: {
        type: 'object',
        required: ['error'],
        properties: {
          error: { type: 'string', description: 'Human-readable error description or code' },
          message: { type: 'string', description: 'Optional detailed explanation' },
          details: { type: 'object', description: 'Optional error context or field validation errors' },
        },
      },
      SuccessResponse: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' },
        },
      },
      PaginationMeta: {
        type: 'object',
        required: ['page', 'limit', 'total', 'totalPages'],
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 142 },
          totalPages: { type: 'integer', example: 8 },
        },
      },

      // ----------------------------------------------------
      // USER & AUTH SCHEMAS
      // ----------------------------------------------------
      UserSummary: {
        type: 'object',
        required: ['id', 'mobile', 'role'],
        properties: {
          id: { type: 'string', example: 'cuid123456789' },
          name: { type: 'string', nullable: true, example: 'علی رضایی' },
          mobile: { type: 'string', example: '09123456789' },
          avatar: { type: 'string', nullable: true, example: 'https://storage.jahat.ir/avatars/user.jpg' },
          role: { $ref: '#/components/schemas/UserRole' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      UserProfile: {
        allOf: [
          { $ref: '#/components/schemas/UserSummary' },
          {
            type: 'object',
            properties: {
              telegramId: { type: 'string', nullable: true },
              updatedAt: { type: 'string', format: 'date-time' },
              certificates: {
                type: 'array',
                items: { $ref: '#/components/schemas/CertificateSummary' },
              },
              orders: {
                type: 'array',
                items: { $ref: '#/components/schemas/OrderSummary' },
              },
            },
          },
        ],
      },
      UserWithRelations: {
        allOf: [
          { $ref: '#/components/schemas/UserSummary' },
          {
            type: 'object',
            properties: {
              _count: {
                type: 'object',
                properties: {
                  orders: { type: 'integer' },
                  certificates: { type: 'integer' },
                  posts: { type: 'integer' },
                },
              },
            },
          },
        ],
      },
      DeviceSession: {
        type: 'object',
        required: ['id', 'deviceId', 'startedAt', 'lastActiveAt'],
        properties: {
          id: { type: 'string' },
          deviceId: { type: 'string' },
          deviceName: { type: 'string', nullable: true, example: 'Chrome on Windows 11' },
          fingerprint: { type: 'string' },
          startedAt: { type: 'string', format: 'date-time' },
          lastActiveAt: { type: 'string', format: 'date-time' },
          expiresAt: { type: 'string', format: 'date-time' },
        },
      },
      SendOtpRequest: {
        type: 'object',
        required: ['mobile'],
        properties: {
          mobile: { type: 'string', description: 'Valid Iranian 11-digit mobile number starting with 09', example: '09123456789' },
          flow: { type: 'string', enum: ['login', 'register'], default: 'login' },
        },
      },
      SendOtpResponse: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'کد تایید ارسال گردید' },
        },
      },
      VerifyOtpRequest: {
        type: 'object',
        required: ['mobile', 'code'],
        properties: {
          mobile: { type: 'string', example: '09123456789' },
          code: { type: 'integer', description: '5-digit numeric OTP code', example: 12345 },
          fingerprint: { type: 'string', description: 'Browser/device fingerprint token', example: 'fp_a98f12c' },
        },
      },
      VerifyOtpResponse: {
        type: 'object',
        required: ['success', 'token', 'user', 'isNewUser'],
        properties: {
          success: { type: 'boolean', example: true },
          token: { type: 'string', description: 'JWT authentication bearer token' },
          user: { $ref: '#/components/schemas/UserSummary' },
          isNewUser: { type: 'boolean', example: false },
        },
      },
      SessionResponse: {
        type: 'object',
        required: ['user'],
        properties: {
          user: { $ref: '#/components/schemas/UserSummary' },
        },
      },
      UpdateProfileRequest: {
        type: 'object',
        properties: {
          name: { type: 'string', example: 'سارا احمدی' },
          avatar: { type: 'string', example: 'https://storage.jahat.ir/avatars/user.png' },
        },
      },
      UpdateUserRoleRequest: {
        type: 'object',
        required: ['role'],
        properties: {
          role: { $ref: '#/components/schemas/UserRole' },
        },
      },
      UserListResponse: {
        type: 'object',
        required: ['users', 'pagination'],
        properties: {
          users: { type: 'array', items: { $ref: '#/components/schemas/UserWithRelations' } },
          pagination: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },

      // ----------------------------------------------------
      // COURSE & CURRICULUM SCHEMAS
      // ----------------------------------------------------
      ProductSummary: {
        type: 'object',
        required: ['id', 'title', 'price', 'thumbnail', 'type'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', example: 'دوره جامع برنامه‌نویسی پایتون' },
          slug: { type: 'string', nullable: true, example: 'python-mastery' },
          description: { type: 'string' },
          price: { type: 'number', example: 1500000 },
          thumbnail: { type: 'string', example: 'https://storage.jahat.ir/courses/thumb.webp' },
          type: { type: 'string', example: 'COURSE' },
          popularity: { type: 'integer', example: 450 },
        },
      },
      CourseSummary: {
        type: 'object',
        required: ['id', 'duration', 'productId', 'product'],
        properties: {
          id: { type: 'string' },
          duration: { type: 'string', example: '۳۵ ساعت' },
          productId: { type: 'string' },
          instructorId: { type: 'string' },
          gradeId: { type: 'string', nullable: true },
          categoryId: { type: 'string', nullable: true },
          product: { $ref: '#/components/schemas/ProductSummary' },
          instructor: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string', nullable: true },
              avatar: { type: 'string', nullable: true },
            },
          },
          _count: {
            type: 'object',
            properties: {
              chapters: { type: 'integer' },
            },
          },
        },
      },
      CourseChapter: {
        type: 'object',
        required: ['id', 'title', 'order', 'lessons'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', example: 'فصل اول: مفاهیم پایه' },
          description: { type: 'string', nullable: true },
          order: { type: 'integer', example: 1 },
          lessons: {
            type: 'array',
            items: { $ref: '#/components/schemas/CourseLesson' },
          },
        },
      },
      CourseLesson: {
        type: 'object',
        required: ['id', 'title', 'duration', 'order', 'isFreePreview'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', example: 'درس اول: متغیرها و انواع داده' },
          description: { type: 'string', nullable: true },
          thumbnailImage: { type: 'string', nullable: true },
          videoUrl: { type: 'string', nullable: true },
          duration: { type: 'integer', description: 'Duration in minutes or seconds', example: 25 },
          order: { type: 'integer', example: 1 },
          isFreePreview: { type: 'boolean', example: false },
          attachmentUrl: { type: 'string', nullable: true },
          chapterId: { type: 'string' },
          mediaAsset: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string' },
              status: { $ref: '#/components/schemas/VideoStatus' },
              hlsMasterUrl: { type: 'string', nullable: true },
              thumbnailUrl: { type: 'string', nullable: true },
              durationSec: { type: 'integer', example: 1500 },
            },
          },
        },
      },
      CourseDetail: {
        allOf: [
          { $ref: '#/components/schemas/CourseSummary' },
          {
            type: 'object',
            properties: {
              targetAudience: { type: 'string', nullable: true },
              videoUrl: { type: 'string', nullable: true },
              features: { type: 'object', nullable: true },
              gallery: { type: 'array', items: { type: 'string' }, nullable: true },
              ratingMode: { type: 'string', example: 'approved_comments' },
              manualRating: { type: 'number', example: 4.9 },
              chapters: {
                type: 'array',
                items: { $ref: '#/components/schemas/CourseChapter' },
              },
            },
          },
        ],
      },
      CreateCourseRequest: {
        type: 'object',
        required: ['title', 'description', 'price', 'duration'],
        properties: {
          title: { type: 'string', example: 'دوره جامع هوش مصنوعی و یادگیری ماشین' },
          slug: { type: 'string', example: 'ai-machine-learning' },
          description: { type: 'string', example: 'آموزش عمیق پایتون، شبکه‌های عصبی و یادگیری عمیق' },
          price: { type: 'number', example: 2500000 },
          thumbnail: { type: 'string', example: 'https://storage.jahat.ir/courses/ai.jpg' },
          duration: { type: 'string', example: '۴۰ ساعت' },
          categoryId: { type: 'string' },
          gradeId: { type: 'string' },
          targetAudience: { type: 'string' },
          videoUrl: { type: 'string' },
          features: { type: 'object' },
          gallery: { type: 'array', items: { type: 'string' } },
        },
      },
      UpdateCourseRequest: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          slug: { type: 'string' },
          description: { type: 'string' },
          price: { type: 'number' },
          thumbnail: { type: 'string' },
          duration: { type: 'string' },
          categoryId: { type: 'string' },
          gradeId: { type: 'string' },
          targetAudience: { type: 'string' },
          videoUrl: { type: 'string' },
          features: { type: 'object' },
          gallery: { type: 'array', items: { type: 'string' } },
        },
      },
      CurriculumLessonInput: {
        type: 'object',
        required: ['title', 'order'],
        properties: {
          title: { type: 'string', example: 'درس اول: ساختار برنامه' },
          description: { type: 'string', nullable: true },
          thumbnailImage: { type: 'string', nullable: true },
          videoUrl: { type: 'string', nullable: true },
          duration: { type: 'integer', example: 15 },
          order: { type: 'integer', example: 1 },
          isFreePreview: { type: 'boolean', default: false },
        },
      },
      CurriculumChapterInput: {
        type: 'object',
        required: ['title', 'order', 'lessons'],
        properties: {
          title: { type: 'string', example: 'فصل اول: شروع کار' },
          description: { type: 'string', nullable: true },
          order: { type: 'integer', example: 1 },
          lessons: {
            type: 'array',
            items: { $ref: '#/components/schemas/CurriculumLessonInput' },
          },
        },
      },
      CurriculumBatchRequest: {
        type: 'object',
        required: ['chapters'],
        properties: {
          chapters: {
            type: 'array',
            items: { $ref: '#/components/schemas/CurriculumChapterInput' },
          },
        },
      },
      CourseListResponse: {
        type: 'object',
        required: ['courses', 'pagination'],
        properties: {
          courses: { type: 'array', items: { $ref: '#/components/schemas/CourseSummary' } },
          pagination: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      CourseDetailResponse: {
        type: 'object',
        required: ['course'],
        properties: {
          course: { $ref: '#/components/schemas/CourseDetail' },
        },
      },
      EnrollResponse: {
        type: 'object',
        required: ['success', 'orderId', 'status'],
        properties: {
          success: { type: 'boolean', example: true },
          orderId: { type: 'string', example: 'ord_cuid9988' },
          status: { $ref: '#/components/schemas/OrderStatus' },
        },
      },

      // ----------------------------------------------------
      // ROADMAP & GAMIFICATION SCHEMAS
      // ----------------------------------------------------
      RoadmapNode: {
        type: 'object',
        required: ['id', 'roadmapId', 'title', 'type', 'order', 'positionX', 'positionY', 'xpReward', 'gemsReward', 'isRequired', 'unlockType'],
        properties: {
          id: { type: 'string' },
          roadmapId: { type: 'string' },
          chapterId: { type: 'string', nullable: true },
          lessonId: { type: 'string', nullable: true },
          examId: { type: 'string', nullable: true },
          title: { type: 'string', example: 'بررسی متغیرها و عملگرها' },
          description: { type: 'string', nullable: true },
          type: { $ref: '#/components/schemas/RoadmapNodeType' },
          order: { type: 'integer', example: 1 },
          positionX: { type: 'number', example: 250.5 },
          positionY: { type: 'number', example: 400.0 },
          xpReward: { type: 'integer', example: 50 },
          gemsReward: { type: 'integer', example: 5 },
          isRequired: { type: 'boolean', example: true },
          unlockType: { $ref: '#/components/schemas/NodeUnlockType' },
          unlockScore: { type: 'number', nullable: true, example: 70 },
          requiredNodeId: { type: 'string', nullable: true },
          config: { type: 'object', nullable: true, additionalProperties: true },
        },
      },
      CanvasConfig: {
        type: 'object',
        additionalProperties: true,
        properties: {
          panX: { type: 'number' },
          panY: { type: 'number' },
          zoom: { type: 'number' },
          theme: { type: 'string' },
        },
      },
      RoadmapDetail: {
        type: 'object',
        required: ['id', 'courseId', 'title', 'isPublished', 'nodes'],
        properties: {
          id: { type: 'string' },
          courseId: { type: 'string' },
          title: { type: 'string', example: 'مسیر یادگیری جامع فرانت‌اند' },
          description: { type: 'string', nullable: true },
          isPublished: { type: 'boolean', example: true },
          canvasConfig: {
            allOf: [{ $ref: '#/components/schemas/CanvasConfig' }],
            nullable: true,
          },
          nodes: {
            type: 'array',
            items: { $ref: '#/components/schemas/RoadmapNode' },
          },
        },
      },
      RoadmapNodeInput: {
        type: 'object',
        required: ['title', 'type', 'positionX', 'positionY'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', example: 'نود اول: مفاهیم پایه' },
          description: { type: 'string' },
          type: { $ref: '#/components/schemas/RoadmapNodeType' },
          chapterId: { type: 'string', nullable: true },
          lessonId: { type: 'string', nullable: true },
          examId: { type: 'string', nullable: true },
          order: { type: 'integer', default: 0 },
          positionX: { type: 'number', example: 100 },
          positionY: { type: 'number', example: 200 },
          xpReward: { type: 'integer', default: 50 },
          gemsReward: { type: 'integer', default: 5 },
          isRequired: { type: 'boolean', default: true },
          unlockType: { $ref: '#/components/schemas/NodeUnlockType', default: 'PREVIOUS_COMPLETED' },
          unlockScore: { type: 'number' },
          requiredNodeId: { type: 'string', nullable: true },
          config: { type: 'object', additionalProperties: true },
        },
      },
      RoadmapBatchUpsertRequest: {
        type: 'object',
        required: ['nodes'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          canvasConfig: { $ref: '#/components/schemas/CanvasConfig' },
          nodes: {
            type: 'array',
            items: { $ref: '#/components/schemas/RoadmapNodeInput' },
          },
        },
      },
      RoadmapAutoGenerateRequest: {
        type: 'object',
        properties: {
          // Only `linear` is implemented (DP3 / B4); the other values were accepted and ignored.
          strategy: { type: 'string', enum: ['linear'], default: 'linear' },
          insertExams: { type: 'boolean', default: true },
          insertBossBattles: { type: 'boolean', default: true },
          startX: { type: 'number', default: 100 },
          startY: { type: 'number', default: 100 },
          spacingY: { type: 'number', default: 150 },
        },
      },
      RoadmapNodeUnlockRequest: {
        type: 'object',
        required: ['userId'],
        properties: {
          userId: { type: 'string', minLength: 1, description: 'The learner the node is unlocked for' },
        },
      },
      RoadmapPublishRequest: {
        type: 'object',
        required: ['isPublished'],
        properties: {
          isPublished: { type: 'boolean', example: true },
        },
      },
      RoadmapResponse: {
        type: 'object',
        required: ['course', 'roadmap'],
        properties: {
          course: { $ref: '#/components/schemas/CourseSummary' },
          roadmap: { $ref: '#/components/schemas/RoadmapDetail' },
        },
      },
      UserNodeProgress: {
        type: 'object',
        required: ['nodeId', 'userId', 'status', 'stars', 'attempts'],
        properties: {
          nodeId: { type: 'string' },
          userId: { type: 'string' },
          status: { $ref: '#/components/schemas/NodeProgressStatus' },
          score: { type: 'number', nullable: true },
          stars: { type: 'integer', minimum: 0, maximum: 3, example: 3 },
          attempts: { type: 'integer', example: 1 },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      UserRoadmapProgress: {
        type: 'object',
        required: ['roadmapId', 'status', 'currentOrder', 'nodesProgress'],
        properties: {
          roadmapId: { type: 'string' },
          status: { type: 'string', example: 'IN_PROGRESS' },
          currentOrder: { type: 'integer', example: 4 },
          nodesProgress: {
            type: 'array',
            items: { $ref: '#/components/schemas/UserNodeProgress' },
          },
        },
      },
      CompleteRoadmapNodeResponse: {
        type: 'object',
        required: ['userRoadmap', 'progress', 'rewards'],
        properties: {
          userRoadmap: { $ref: '#/components/schemas/UserRoadmapProgress' },
          progress: { $ref: '#/components/schemas/UserRoadmapProgress' },
          rewards: {
            type: 'object',
            required: ['xp', 'gems'],
            description: 'Granted on this call. Zero when the node was already COMPLETED.',
            properties: {
              xp: { type: 'integer', minimum: 0, example: 50 },
              gems: { type: 'integer', minimum: 0, example: 5 },
            },
          },
        },
      },

      // ----------------------------------------------------
      // EXAMS & QUIZZES SCHEMAS
      // ----------------------------------------------------
      ExamQuestion: {
        type: 'object',
        required: ['id', 'examId', 'questionText', 'type', 'score', 'order'],
        properties: {
          id: { type: 'string' },
          examId: { type: 'string' },
          questionText: { type: 'string', example: 'خروجی دستور print(type([])) چیست؟' },
          mediaUrl: { type: 'string', nullable: true },
          type: { $ref: '#/components/schemas/QuestionType' },
          submissionType: { $ref: '#/components/schemas/SubmissionType' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', example: 'opt_1' },
                text: { type: 'string', example: "<class 'list'>" },
              },
            },
          },
          correctAnswer: { type: 'string', nullable: true },
          rubric: { type: 'string', nullable: true },
          score: { type: 'number', example: 1.0 },
          damagePoints: { type: 'integer', example: 25 },
          order: { type: 'integer', example: 1 },
        },
      },
      ExamSummary: {
        type: 'object',
        required: ['id', 'courseId', 'title', 'type', 'difficulty', 'durationMin', 'passScore', 'xpReward'],
        properties: {
          id: { type: 'string' },
          courseId: { type: 'string' },
          title: { type: 'string', example: 'نبرد نهایی با غول معادلات دیفرانسیل' },
          description: { type: 'string', nullable: true },
          type: { $ref: '#/components/schemas/ExamType' },
          difficulty: { $ref: '#/components/schemas/ExamDifficulty' },
          bossType: { $ref: '#/components/schemas/PredefinedBossType', nullable: true },
          durationMin: { type: 'integer', example: 45 },
          durationMinutes: { type: 'integer', example: 45 },
          passScore: { type: 'number', example: 60.0 },
          xpReward: { type: 'integer', example: 250 },
          startTime: { type: 'string', format: 'date-time' },
          endTime: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
          _count: {
            type: 'object',
            properties: {
              questions: { type: 'integer' },
              submissions: { type: 'integer' },
            },
          },
        },
      },
      ExamDetail: {
        allOf: [
          { $ref: '#/components/schemas/ExamSummary' },
          {
            type: 'object',
            properties: {
              questions: {
                type: 'array',
                items: { $ref: '#/components/schemas/ExamQuestion' },
              },
            },
          },
        ],
      },
      ExamQuestionInput: {
        type: 'object',
        required: ['questionText', 'type'],
        properties: {
          id: { type: 'string' },
          questionText: { type: 'string', example: 'مقدار عبارت منطقی زیر چیست؟' },
          mediaUrl: { type: 'string', nullable: true },
          type: { $ref: '#/components/schemas/QuestionType', default: 'MULTIPLE_CHOICE' },
          submissionType: { $ref: '#/components/schemas/SubmissionType', default: 'IN_APP_INPUT' },
          options: { type: 'array', items: { type: 'object' } },
          correctAnswer: { type: 'string', nullable: true },
          rubric: { type: 'string', nullable: true },
          score: { type: 'number', default: 1.0 },
          damagePoints: { type: 'integer', default: 20 },
          order: { type: 'integer', default: 0 },
        },
      },
      CreateExamRequest: {
        type: 'object',
        required: ['courseId', 'title'],
        properties: {
          courseId: { type: 'string' },
          title: { type: 'string', example: 'کوییز ارزیابی میان‌دوره' },
          description: { type: 'string' },
          type: { $ref: '#/components/schemas/ExamType', default: 'CHAPTER_EXAM' },
          difficulty: { $ref: '#/components/schemas/ExamDifficulty', default: 'MEDIUM' },
          isRandomDiff: { type: 'boolean', default: false },
          bossType: { $ref: '#/components/schemas/PredefinedBossType' },
          isRandomBoss: { type: 'boolean', default: false },
          durationMin: { type: 'integer', default: 30 },
          passScore: { type: 'number', default: 50 },
          xpReward: { type: 'integer', default: 100 },
          questions: {
            type: 'array',
            items: { $ref: '#/components/schemas/ExamQuestionInput' },
          },
        },
      },
      UpdateExamRequest: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          type: { $ref: '#/components/schemas/ExamType' },
          difficulty: { $ref: '#/components/schemas/ExamDifficulty' },
          bossType: { $ref: '#/components/schemas/PredefinedBossType' },
          durationMin: { type: 'integer' },
          passScore: { type: 'number' },
          xpReward: { type: 'integer' },
          questions: {
            type: 'array',
            items: { $ref: '#/components/schemas/ExamQuestionInput' },
          },
        },
      },
      QuestionAnswerInput: {
        type: 'object',
        required: ['questionId'],
        properties: {
          questionId: { type: 'string' },
          selectedOption: { type: 'string', nullable: true },
          answerText: { type: 'string', nullable: true },
          uploadedFileUrl: { type: 'string', nullable: true },
        },
      },
      SubmitExamRequest: {
        type: 'object',
        required: ['answers'],
        properties: {
          submissionId: { type: 'string' },
          examSessionId: { type: 'string' },
          submissionToken: { type: 'string' },
          paperAttachmentUrl: { type: 'string' },
          timeSpentSeconds: { type: 'integer' },
          answers: {
            type: 'array',
            items: { $ref: '#/components/schemas/QuestionAnswerInput' },
          },
        },
      },
      ExamSubmissionDetail: {
        type: 'object',
        required: ['id', 'examId', 'userId', 'totalScore', 'isPassed', 'bossDefeated', 'status'],
        properties: {
          id: { type: 'string' },
          examId: { type: 'string' },
          userId: { type: 'string' },
          assignedBoss: { $ref: '#/components/schemas/PredefinedBossType', nullable: true },
          assignedDiff: { $ref: '#/components/schemas/ExamDifficulty', nullable: true },
          totalScore: { type: 'number', example: 85.5 },
          isPassed: { type: 'boolean', example: true },
          bossDefeated: { type: 'boolean', example: true },
          status: { $ref: '#/components/schemas/SubmissionStatus' },
          feedback: { type: 'string', nullable: true },
          startedAt: { type: 'string', format: 'date-time' },
          submittedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      GradeExamSubmissionRequest: {
        type: 'object',
        required: ['grades'],
        properties: {
          grades: {
            type: 'array',
            items: {
              type: 'object',
              required: ['questionId', 'score'],
              properties: {
                questionId: { type: 'string' },
                score: { type: 'number' },
                feedback: { type: 'string' },
              },
            },
          },
          overallFeedback: { type: 'string' },
          bossDefeated: { type: 'boolean' },
        },
      },
      InVideoQuizOption: {
        type: 'object',
        required: ['id', 'text', 'isCorrect'],
        properties: {
          id: { type: 'string', example: 'A' },
          text: { type: 'string', example: 'گزینه صحیح است' },
          isCorrect: { type: 'boolean', example: true },
        },
      },
      InVideoQuiz: {
        type: 'object',
        required: ['id', 'lessonId', 'timestampSec', 'question', 'options', 'xpReward'],
        properties: {
          id: { type: 'string' },
          lessonId: { type: 'string' },
          timestampSec: { type: 'integer', example: 340 },
          question: { type: 'string', example: 'کدام نوع داده تغییرناپذیر (Immutable) است؟' },
          type: { type: 'string', example: 'MULTIPLE_CHOICE' },
          options: {
            type: 'array',
            items: { $ref: '#/components/schemas/InVideoQuizOption' },
          },
          explanation: { type: 'string', nullable: true },
          xpReward: { type: 'integer', example: 15 },
        },
      },
      CreateInVideoQuizRequest: {
        type: 'object',
        required: ['timestampSec', 'question', 'options'],
        properties: {
          timestampSec: { type: 'integer', example: 120 },
          question: { type: 'string' },
          type: { type: 'string', default: 'MULTIPLE_CHOICE' },
          options: {
            type: 'array',
            items: { $ref: '#/components/schemas/InVideoQuizOption' },
          },
          explanation: { type: 'string' },
          xpReward: { type: 'integer', default: 10 },
        },
      },
      SubmitInVideoQuizRequest: {
        type: 'object',
        required: ['selectedOptionId'],
        properties: {
          selectedOptionId: { type: 'string', example: 'A' },
        },
      },
      InVideoQuizSubmissionResponse: {
        type: 'object',
        required: ['isCorrect', 'xpEarned'],
        properties: {
          isCorrect: { type: 'boolean', example: true },
          xpEarned: { type: 'integer', example: 15 },
          explanation: { type: 'string', nullable: true },
        },
      },
      InVideoQuizSummary: {
        type: 'object',
        required: ['id', 'courseId', 'lessonId', 'title', 'question', 'timestampSec', 'createdAt', 'updatedAt'],
        properties: {
          id: { type: 'string' },
          courseId: { type: 'string' },
          lessonId: { type: 'string' },
          title: { type: 'string' },
          question: { type: 'string' },
          description: { type: 'string', nullable: true },
          type: { type: 'string', example: 'MULTIPLE_CHOICE' },
          timestampSec: { type: 'integer' },
          xpReward: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ExamListResponse: {
        type: 'object',
        required: ['exams', 'quizzes', 'totalCount', 'page', 'limit'],
        properties: {
          exams: { type: 'array', items: { $ref: '#/components/schemas/ExamSummary' } },
          quizzes: { type: 'array', items: { $ref: '#/components/schemas/InVideoQuizSummary' } },
          totalCount: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
        },
      },

      // ----------------------------------------------------
      // POSTS & BLOG SCHEMAS
      // ----------------------------------------------------
      Category: {
        type: 'object',
        required: ['id', 'name', 'slug'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'برنامه‌نویسی وب' },
          slug: { type: 'string', example: 'web-development' },
          description: { type: 'string', nullable: true },
        },
      },
      Tag: {
        type: 'object',
        required: ['id', 'name', 'slug'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'Next.js' },
          slug: { type: 'string', example: 'next-js' },
        },
      },
      PostSummary: {
        type: 'object',
        required: ['id', 'title', 'slug', 'status', 'createdAt'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', example: 'راهنمای جامع معماری Next.js 16' },
          slug: { type: 'string', example: 'nextjs-16-complete-guide' },
          excerpt: { type: 'string', nullable: true },
          featuredImage: { type: 'string', nullable: true },
          status: { $ref: '#/components/schemas/PostStatus' },
          publishedAt: { type: 'string', format: 'date-time', nullable: true },
          author: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string', nullable: true },
              avatar: { type: 'string', nullable: true },
            },
          },
          categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } },
          tags: { type: 'array', items: { $ref: '#/components/schemas/Tag' } },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      PostDetail: {
        allOf: [
          { $ref: '#/components/schemas/PostSummary' },
          {
            type: 'object',
            required: ['content'],
            properties: {
              content: { type: 'string', description: 'MDX or HTML serialized article body' },
              metaTitle: { type: 'string', nullable: true },
              metaDescription: { type: 'string', nullable: true },
              updatedAt: { type: 'string', format: 'date-time' },
            },
          },
        ],
      },
      CreatePostRequest: {
        type: 'object',
        required: ['title', 'content'],
        properties: {
          title: { type: 'string', example: 'راهنمای مقدماتی معماری میکروسرویس' },
          slug: { type: 'string' },
          excerpt: { type: 'string' },
          content: { type: 'string' },
          featuredImage: { type: 'string' },
          status: { $ref: '#/components/schemas/PostStatus', default: 'DRAFT' },
          metaTitle: { type: 'string' },
          metaDescription: { type: 'string' },
          categoryIds: { type: 'array', items: { type: 'string' } },
          tagIds: { type: 'array', items: { type: 'string' } },
        },
      },
      CreateInternalDraftPostRequest: {
        type: 'object',
        required: ['title', 'content'],
        properties: {
          title: { type: 'string' },
          slug: { type: 'string' },
          excerpt: { type: 'string' },
          content: { type: 'string' },
          featuredImage: { type: 'string' },
          authorId: { type: 'string' },
          categoryIds: { type: 'array', items: { type: 'string' } },
          tagIds: { type: 'array', items: { type: 'string' } },
        },
      },
      UpdatePostRequest: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          slug: { type: 'string' },
          excerpt: { type: 'string' },
          content: { type: 'string' },
          featuredImage: { type: 'string' },
          status: { $ref: '#/components/schemas/PostStatus' },
          metaTitle: { type: 'string' },
          metaDescription: { type: 'string' },
        },
      },
      PostListResponse: {
        type: 'object',
        required: ['posts', 'pagination'],
        properties: {
          posts: { type: 'array', items: { $ref: '#/components/schemas/PostSummary' } },
          pagination: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      PostDetailResponse: {
        type: 'object',
        required: ['post'],
        properties: {
          post: { $ref: '#/components/schemas/PostDetail' },
        },
      },

      // ----------------------------------------------------
      // AI MULTI-AGENT STUDIO SCHEMAS
      // ----------------------------------------------------
      GenerationStep: {
        type: 'object',
        required: ['id', 'key', 'name', 'order', 'status'],
        properties: {
          id: { type: 'string' },
          key: { type: 'string', example: 'editorial_planning' },
          name: { type: 'string', example: 'برنامه‌ریزی محتوایی و کلمات کلیدی' },
          order: { type: 'integer', example: 1 },
          status: { $ref: '#/components/schemas/GenerationStepStatus' },
          progressPercent: { type: 'integer', example: 100 },
          progressMessage: { type: 'string', nullable: true },
          model: { type: 'string', nullable: true, example: 'claude-3-7-sonnet' },
          cost: { type: 'string', example: '0.0450' },
          startedAt: { type: 'string', format: 'date-time', nullable: true },
          completedAt: { type: 'string', format: 'date-time', nullable: true },
          output: { type: 'object', nullable: true },
        },
      },
      GenerationRunSummary: {
        type: 'object',
        required: ['id', 'type', 'status', 'progressPercent', 'createdAt'],
        properties: {
          id: { type: 'string' },
          type: { type: 'string', example: 'SCHEDULED' },
          triggerSource: { type: 'string', example: 'admin' },
          status: { $ref: '#/components/schemas/GenerationRunStatus' },
          currentStepKey: { type: 'string', nullable: true },
          progressPercent: { type: 'integer', example: 75 },
          topic: { type: 'string', nullable: true, example: 'بهینه‌سازی پایگاه داده در پایتون' },
          title: { type: 'string', nullable: true },
          inputTokens: { type: 'integer', example: 14200 },
          outputTokens: { type: 'integer', example: 3800 },
          totalCost: { type: 'string', example: '0.1240' },
          createdAt: { type: 'string', format: 'date-time' },
          steps: {
            type: 'array',
            items: { $ref: '#/components/schemas/GenerationStep' },
          },
        },
      },
      GenerationRunDetail: {
        allOf: [
          { $ref: '#/components/schemas/GenerationRunSummary' },
          {
            type: 'object',
            properties: {
              postId: { type: 'string', nullable: true },
              postActionId: { type: 'string', nullable: true },
              startedAt: { type: 'string', format: 'date-time', nullable: true },
              completedAt: { type: 'string', format: 'date-time', nullable: true },
              errorCode: { type: 'string', nullable: true },
              errorMessage: { type: 'string', nullable: true },
            },
          },
        ],
      },
      CreateGenerationRunRequest: {
        type: 'object',
        required: ['topic'],
        properties: {
          topic: { type: 'string', example: 'آموزش سیستم صف BullMQ و Redis در نودجی‌اس' },
          title: { type: 'string' },
          scheduledPostId: { type: 'string' },
          customPrompt: { type: 'string' },
        },
      },
      GenerationRunListResponse: {
        type: 'object',
        required: ['runs', 'total', 'page', 'limit'],
        properties: {
          runs: { type: 'array', items: { $ref: '#/components/schemas/GenerationRunSummary' } },
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
        },
      },
      GenerationEvent: {
        type: 'object',
        required: ['id', 'runId', 'type', 'createdAt'],
        properties: {
          id: { type: 'string' },
          runId: { type: 'string' },
          stepKey: { type: 'string', nullable: true },
          type: { type: 'string', example: 'STEP_COMPLETED' },
          message: { type: 'string', nullable: true },
          progress: { type: 'integer', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      // ----------------------------------------------------
      // AI SERVICE (SYNCHRONOUS & RAG)
      // ----------------------------------------------------
      ChatMessage: {
        type: 'object',
        required: ['role', 'content'],
        properties: {
          role: { type: 'string', enum: ['system', 'user', 'assistant'] },
          content: { type: 'string' },
        },
      },
      ChatStreamRequest: {
        type: 'object',
        required: ['messages'],
        properties: {
          messages: {
            type: 'array',
            items: { $ref: '#/components/schemas/ChatMessage' },
          },
          courseId: { type: 'string' },
          lessonId: { type: 'string' },
        },
      },
      QuizGenerateRequest: {
        type: 'object',
        properties: {
          topic: { type: 'string', example: 'آرایه‌ها در تایپ‌اسکریپت' },
          courseId: { type: 'string' },
          lessonId: { type: 'string' },
          numQuestions: { type: 'integer', default: 5 },
          difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'], default: 'MEDIUM' },
        },
      },
      GeneratedQuizData: {
        type: 'object',
        required: ['title', 'questions'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          questions: {
            type: 'array',
            items: {
              type: 'object',
              required: ['id', 'text', 'options', 'correctOptionId', 'explanation'],
              properties: {
                id: { type: 'string' },
                text: { type: 'string' },
                options: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      text: { type: 'string' },
                    },
                  },
                },
                correctOptionId: { type: 'string' },
                explanation: { type: 'string' },
                difficulty: { type: 'string' },
              },
            },
          },
        },
      },
      QuizGenerateResponse: {
        type: 'object',
        required: ['success', 'data'],
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/GeneratedQuizData' },
        },
      },
      ExamAnalyzeRequest: {
        type: 'object',
        required: ['examId', 'studentAnswers'],
        properties: {
          examId: { type: 'string' },
          locale: { type: 'string', enum: ['fa-IR'] },
          studentAnswers: {
            type: 'array',
            items: {
              type: 'object',
              required: ['questionId', 'questionText', 'selectedOptionId', 'correctOptionId', 'isCorrect'],
              properties: {
                questionId: { type: 'string' },
                questionText: { type: 'string' },
                topic: { type: 'string' },
                selectedOptionId: { type: 'string' },
                correctOptionId: { type: 'string' },
                isCorrect: { type: 'boolean' },
              },
            },
          },
          examDetails: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              courseTitle: { type: 'string' },
              passingScore: { type: 'number' },
            },
          },
        },
      },
      ExamAnalyzeResponse: {
        type: 'object',
        required: ['success', 'data'],
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              overallScore: { type: 'number' },
              grade: { type: 'string' },
              summary: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              weaknesses: { type: 'array', items: { type: 'string' } },
              topicBreakdown: { type: 'array', items: { type: 'object' } },
              recommendedStudyTopics: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },

      // ----------------------------------------------------
      // MEDIA SCHEMAS
      // ----------------------------------------------------
      MediaAssetDetail: {
        type: 'object',
        required: ['id', 'originalFilename', 'status', 'fileSize'],
        properties: {
          id: { type: 'string' },
          title: { type: 'string', nullable: true },
          originalFilename: { type: 'string' },
          rawS3Key: { type: 'string', nullable: true },
          hlsMasterUrl: { type: 'string', nullable: true },
          thumbnailUrl: { type: 'string', nullable: true },
          storyboardVttUrl: { type: 'string', nullable: true },
          durationSec: { type: 'integer' },
          fileSize: { type: 'string', example: '104857600' },
          resolutions: { type: 'array', items: { type: 'string' } },
          status: { $ref: '#/components/schemas/VideoStatus' },
          encodingProgress: { type: 'integer', example: 100 },
          errorMessage: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      MediaUploadUrlRequest: {
        type: 'object',
        required: ['filename', 'fileSize'],
        properties: {
          filename: { type: 'string', example: 'lesson-video-01.mp4' },
          fileSize: { type: 'integer', description: 'File size in bytes', example: 524288000 },
          title: { type: 'string' },
          lessonId: { type: 'string' },
        },
      },
      MediaUploadUrlResponse: {
        type: 'object',
        required: ['assetId', 'rawS3Key', 'uploadUrl', 'bucket'],
        properties: {
          assetId: { type: 'string' },
          rawS3Key: { type: 'string' },
          uploadUrl: { type: 'string' },
          bucket: { type: 'string', example: 'jahat-media' },
        },
      },
      UpdateTranscodeRequest: {
        type: 'object',
        properties: {
          status: { $ref: '#/components/schemas/VideoStatus' },
          encodingProgress: { type: 'integer', minimum: 0, maximum: 100 },
          hlsMasterUrl: { type: 'string' },
          thumbnailUrl: { type: 'string' },
          storyboardVttUrl: { type: 'string' },
          durationSec: { type: 'integer' },
          resolutions: { type: 'array', items: { type: 'string' } },
          errorMessage: { type: 'string' },
        },
      },
      MediaAssetListResponse: {
        type: 'object',
        required: ['assets', 'pagination'],
        properties: {
          assets: { type: 'array', items: { $ref: '#/components/schemas/MediaAssetDetail' } },
          pagination: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      MediaAction: {
        type: 'object',
        required: ['id', 'mediaUrl', 'action', 'status', 'userId', 'createdAt'],
        properties: {
          id: { type: 'string' },
          mediaUrl: { type: 'string' },
          action: { type: 'string', enum: ['DELETE', 'EDIT', 'RENAME'] },
          reason: { type: 'string', nullable: true },
          status: { $ref: '#/components/schemas/WorkflowActionStatus' },
          userId: { type: 'string' },
          reviewerId: { type: 'string', nullable: true },
          reviewNote: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      // ----------------------------------------------------
      // ORDERS & PAYMENTS SCHEMAS
      // ----------------------------------------------------
      OrderItem: {
        type: 'object',
        required: ['id', 'productId', 'quantity', 'price'],
        properties: {
          id: { type: 'string' },
          productId: { type: 'string' },
          quantity: { type: 'integer', example: 1 },
          price: { type: 'number', example: 1500000 },
          product: { $ref: '#/components/schemas/ProductSummary' },
        },
      },
      OrderSummary: {
        type: 'object',
        required: ['id', 'totalPrice', 'priceAfterDiscount', 'status', 'trackingCode', 'createdAt'],
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          totalPrice: { type: 'number', example: 1500000 },
          discountAmount: { type: 'number', example: 300000 },
          priceAfterDiscount: { type: 'number', example: 1200000 },
          couponCode: { type: 'string', nullable: true },
          status: { $ref: '#/components/schemas/OrderStatus' },
          trackingCode: { type: 'string', example: 'trk_9918231' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      OrderDetail: {
        allOf: [
          { $ref: '#/components/schemas/OrderSummary' },
          {
            type: 'object',
            properties: {
              firstName: { type: 'string' },
              lastName: { type: 'string' },
              phone: { type: 'string' },
              email: { type: 'string', nullable: true },
              address: { type: 'string', nullable: true },
              paymentRefId: { type: 'string', nullable: true },
              items: {
                type: 'array',
                items: { $ref: '#/components/schemas/OrderItem' },
              },
            },
          },
        ],
      },
      CreateOrderRequest: {
        type: 'object',
        required: ['productId'],
        properties: {
          productId: { type: 'string' },
          couponCode: { type: 'string' },
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          phone: { type: 'string' },
          address: { type: 'string' },
        },
      },
      ValidateCouponRequest: {
        type: 'object',
        required: ['code'],
        properties: {
          code: { type: 'string', example: 'NOROOZ1404' },
          productId: { type: 'string' },
        },
      },
      ValidateCouponResponse: {
        type: 'object',
        required: ['valid', 'discountPercent', 'code'],
        properties: {
          valid: { type: 'boolean', example: true },
          discountPercent: { type: 'number', example: 20 },
          code: { type: 'string', example: 'NOROOZ1404' },
          message: { type: 'string' },
        },
      },
      ZarinpalVerifyRequest: {
        type: 'object',
        required: ['authority', 'amount'],
        properties: {
          authority: { type: 'string', example: 'A00000000000000000000000000123456789' },
          amount: { type: 'number', description: 'Amount in Tomans', example: 1200000 },
          merchantId: { type: 'string' },
        },
      },
      ZarinpalVerifyResponse: {
        type: 'object',
        required: ['success'],
        properties: {
          success: { type: 'boolean', example: true },
          refId: { type: 'integer', example: 12345678 },
          code: { type: 'integer', example: 100 },
          error: { type: 'string' },
        },
      },
      PaymentReconciliationResponse: {
        type: 'object',
        required: ['reconciledCount', 'expiredCount', 'timestamp'],
        properties: {
          reconciledCount: { type: 'integer', example: 2 },
          expiredCount: { type: 'integer', example: 7 },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      LessonNote: {
        type: 'object',
        required: ['id', 'userId', 'courseId', 'lessonId', 'timestampSec', 'content', 'createdAt'],
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          courseId: { type: 'string' },
          lessonId: { type: 'string' },
          timestampSec: { type: 'number', example: 142.5 },
          content: { type: 'string', example: 'نکته مهم: اتحاد مربع دوجمله‌ای همیشه سه جمله تولید می‌کند.' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CreateLessonNoteRequest: {
        type: 'object',
        required: ['courseId', 'lessonId', 'timestampSec', 'content'],
        properties: {
          courseId: { type: 'string' },
          lessonId: { type: 'string' },
          timestampSec: { type: 'number', example: 142.5 },
          content: { type: 'string', example: 'نکته مهم: اتحاد مربع دوجمله‌ای همیشه سه جمله تولید می‌کند.' },
        },
      },
      LessonNoteListResponse: {
        type: 'object',
        required: ['notes'],
        properties: {
          notes: {
            type: 'array',
            items: { $ref: '#/components/schemas/LessonNote' },
          },
        },
      },
      InteractiveCheckpoint: {
        type: 'object',
        required: ['id', 'lessonId', 'timestampSec', 'title', 'question', 'options', 'correctIndex', 'explanation', 'isRequired'],
        properties: {
          id: { type: 'string' },
          lessonId: { type: 'string' },
          timestampSec: { type: 'number' },
          title: { type: 'string' },
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          isRequired: { type: 'boolean', default: true },
        },
      },
      InteractiveCheckpointListResponse: {
        type: 'object',
        required: ['success', 'checkpoints'],
        properties: {
          success: { type: 'boolean', example: true },
          checkpoints: {
            type: 'array',
            items: { $ref: '#/components/schemas/InteractiveCheckpoint' },
          },
        },
      },
      CreateInteractiveCheckpointRequest: {
        type: 'object',
        required: ['timestampSec', 'title', 'question', 'options', 'correctIndex', 'explanation'],
        properties: {
          timestampSec: { type: 'number', example: 142.5 },
          title: { type: 'string', example: 'تست خودسنجی ویدیو' },
          question: { type: 'string' },
          options: { type: 'array', minItems: 2, items: { type: 'string' } },
          correctIndex: { type: 'integer', example: 1 },
          explanation: { type: 'string' },
          isRequired: { type: 'boolean', default: true },
        },
      },
      UpdateInteractiveCheckpointRequest: {
        type: 'object',
        properties: {
          timestampSec: { type: 'number', example: 142.5 },
          title: { type: 'string' },
          question: { type: 'string' },
          options: { type: 'array', minItems: 2, items: { type: 'string' } },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          isRequired: { type: 'boolean' },
        },
      },
      CreateLearningNoteRequest: {
        type: 'object',
        required: ['timestampSec', 'content'],
        properties: {
          id: { type: 'string', description: 'Existing note id to update in place' },
          courseId: { type: 'string' },
          timestampSec: { type: 'number', example: 142.5 },
          content: { type: 'string' },
        },
      },
      UpdateLearningNoteRequest: {
        type: 'object',
        properties: {
          timestampSec: { type: 'number', example: 142.5 },
          content: { type: 'string' },
        },
      },
      RolePermissionMatrix: {
        type: 'object',
        description: 'Map of role name to a boolean capability record',
        additionalProperties: {
          type: 'object',
          additionalProperties: { type: 'boolean' },
        },
      },
      PermissionMatrixResponse: {
        type: 'object',
        required: ['success', 'permissions', 'defaults'],
        properties: {
          success: { type: 'boolean', example: true },
          permissions: { $ref: '#/components/schemas/RolePermissionMatrix' },
          defaults: { $ref: '#/components/schemas/RolePermissionMatrix' },
        },
      },
      EffectivePermissionsResponse: {
        type: 'object',
        required: ['success', 'role', 'permissions'],
        properties: {
          success: { type: 'boolean', example: true },
          role: { type: 'string', example: 'WRITER' },
          permissions: {
            type: 'object',
            additionalProperties: { type: 'boolean' },
          },
        },
      },
      UpdatePermissionsRequest: {
        type: 'object',
        required: ['permissions'],
        properties: {
          permissions: { $ref: '#/components/schemas/RolePermissionMatrix' },
        },
      },
      UpdateProfileWithOtpRequest: {
        type: 'object',
        properties: {
          firstName: { type: 'string' },
          lastName: { type: 'string' },
          newMobile: { type: 'string', example: '09123456789' },
          otpCode: { type: 'string', example: '12345' },
        },
      },

      // ----------------------------------------------------
      // CERTIFICATES SCHEMAS
      // ----------------------------------------------------
      CertificateSummary: {
        type: 'object',
        required: ['id', 'certificateNo', 'status', 'createdAt'],
        properties: {
          id: { type: 'string' },
          certificateNo: { type: 'string', example: 'JHT-2026-9817' },
          userId: { type: 'string' },
          courseId: { type: 'string' },
          status: { type: 'string', example: 'valid' },
          createdAt: { type: 'string', format: 'date-time' },
          courseTitle: { type: 'string' },
        },
      },

      // ----------------------------------------------------
      // COMMENTS SCHEMAS
      // ----------------------------------------------------
      CommentDetail: {
        type: 'object',
        required: ['id', 'content', 'type', 'connectId', 'status', 'createdAt'],
        properties: {
          id: { type: 'string' },
          content: { type: 'string', example: 'دوره بسیار عالی و کاربردی بود، ممنون از استاد' },
          type: { type: 'string', example: 'course' },
          connectId: { type: 'string' },
          status: { $ref: '#/components/schemas/WorkflowActionStatus' },
          rating: { type: 'integer', minimum: 1, maximum: 5, nullable: true },
          showOnLanding: { type: 'boolean', default: false },
          user: { $ref: '#/components/schemas/UserSummary' },
          replies: {
            type: 'array',
            items: { type: 'object' },
          },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      // ----------------------------------------------------
      // ANALYTICS SCHEMAS
      // ----------------------------------------------------
      LessonProgressRecord: {
        type: 'object',
        required: ['userId', 'lessonId', 'progress', 'currentTime', 'completed'],
        properties: {
          userId: { type: 'string' },
          lessonId: { type: 'string' },
          progress: { type: 'integer', minimum: 0, maximum: 100, example: 85 },
          currentTime: { type: 'integer', example: 720 },
          completed: { type: 'boolean', example: false },
          lastWatchedAt: { type: 'string', format: 'date-time' },
        },
      },
      TrackLessonProgressRequest: {
        type: 'object',
        required: ['lessonId', 'progress', 'currentTime'],
        properties: {
          lessonId: { type: 'string' },
          progress: { type: 'integer', minimum: 0, maximum: 100, example: 92 },
          currentTime: { type: 'integer', minimum: 0, example: 1240 },
          completed: { type: 'boolean' },
        },
      },
      LessonProgressResponse: {
        type: 'object',
        required: ['success', 'progress'],
        properties: {
          success: { type: 'boolean', example: true },
          progress: { $ref: '#/components/schemas/LessonProgressRecord' },
        },
      },
      CourseProgressResponse: {
        type: 'object',
        required: ['courseId', 'totalLessons', 'completedLessons', 'overallPercent', 'chapters'],
        properties: {
          courseId: { type: 'string' },
          totalLessons: { type: 'integer', example: 24 },
          completedLessons: { type: 'integer', example: 18 },
          overallPercent: { type: 'integer', example: 75 },
          chapters: { type: 'array', items: { type: 'object' } },
        },
      },
      DashboardMetrics: {
        type: 'object',
        required: ['totalUsers', 'totalCourses', 'totalOrders', 'totalPosts'],
        properties: {
          totalUsers: { type: 'integer', example: 1250 },
          totalCourses: { type: 'integer', example: 18 },
          totalOrders: { type: 'integer', example: 890 },
          totalPosts: { type: 'integer', example: 74 },
        },
      },
      DashboardMetricsResponse: {
        type: 'object',
        required: ['metrics', 'recentOrders'],
        properties: {
          metrics: { $ref: '#/components/schemas/DashboardMetrics' },
          recentOrders: {
            type: 'array',
            items: { $ref: '#/components/schemas/OrderSummary' },
          },
        },
      },

      // ----------------------------------------------------
      // SETTINGS & MCP SCHEMAS
      // ----------------------------------------------------
      ModelRoutingConfig: {
        type: 'object',
        required: ['taskName', 'primaryModelName', 'fallbackModels'],
        properties: {
          taskName: { type: 'string', example: 'editorial_outline' },
          primaryModelName: { type: 'string', example: 'claude-3-7-sonnet' },
          fallbackModels: { type: 'array', items: { type: 'string' }, example: ['gpt-4o', 'gemini-2.5-flash'] },
          config: { type: 'object', nullable: true },
        },
      },
      SettingsResponse: {
        type: 'object',
        required: ['settings'],
        properties: {
          settings: {
            type: 'object',
            additionalProperties: { type: 'string' },
            example: {
              siteTitle: 'موسسه آموزشی جهت',
              currency: 'TOMAN',
              contactPhone: '02188888888',
            },
          },
        },
      },
      UpdateSettingsRequest: {
        type: 'object',
        additionalProperties: { type: 'string' },
      },
      ModelMatrixResponse: {
        type: 'object',
        required: ['matrix'],
        properties: {
          matrix: {
            type: 'array',
            items: { $ref: '#/components/schemas/ModelRoutingConfig' },
          },
        },
      },
      UpdateModelRoutingRequest: {
        type: 'object',
        required: ['primaryModelName'],
        properties: {
          primaryModelName: { type: 'string', example: 'claude-3-7-sonnet' },
          fallbackModels: { type: 'array', items: { type: 'string' } },
          config: { type: 'object' },
        },
      },
      McpServer: {
        type: 'object',
        required: ['id', 'name', 'type', 'isEnabled'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'brave-search-mcp' },
          type: { type: 'string', enum: ['sse', 'stdio', 'http'], default: 'sse' },
          url: { type: 'string', nullable: true },
          command: { type: 'string', nullable: true },
          args: { type: 'array', items: { type: 'string' }, nullable: true },
          env: { type: 'object', additionalProperties: { type: 'string' }, nullable: true },
          headers: { type: 'object', additionalProperties: { type: 'string' }, nullable: true },
          isEnabled: { type: 'boolean', default: true },
        },
      },

      // ----------------------------------------------------
      // NOTIFICATIONS SCHEMAS
      // ----------------------------------------------------
      NotificationItem: {
        type: 'object',
        required: ['id', 'userId', 'title', 'body', 'read', 'createdAt'],
        properties: {
          id: { type: 'string' },
          userId: { type: 'string' },
          title: { type: 'string', example: 'نمره آزمون شما ثبت شد' },
          body: { type: 'string', example: 'شما در آزمون غول جبر سایه‌ها نمره ۹۰ را کسب کردید.' },
          image: { type: 'string', nullable: true },
          url: { type: 'string', nullable: true },
          read: { type: 'boolean', example: false },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      // ----------------------------------------------------
      // HEALTH CHECK SCHEMAS
      // ----------------------------------------------------
      HealthResponse: {
        type: 'object',
        required: ['status', 'timestamp'],
        properties: {
          status: { type: 'string', example: 'OK' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      HealthReadyResponse: {
        type: 'object',
        required: ['status', 'database', 'pgvector'],
        properties: {
          status: { type: 'string', example: 'READY' },
          database: { type: 'string', example: 'OK' },
          pgvector: { type: 'string', example: 'OK' },
        },
      },
      HealthLiveResponse: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', example: 'LIVE' },
        },
      },

      // ----------------------------------------------------
      // REMEDIAL & DIAGNOSTIC SCHEMAS
      // ----------------------------------------------------
      RemedialInterventionCard: {
        type: 'object',
        required: ['id', 'actionType', 'title', 'description', 'isCompleted'],
        properties: {
          id: { type: 'string', example: 'act_482910' },
          actionType: { $ref: '#/components/schemas/RemedialActionType' },
          title: { type: 'string', example: 'مرور ویدیویی مفهوم هم‌ارزی‌ها در حد' },
          description: { type: 'string', example: 'مشاهده دقایق ۱۲ تا ۱۸ ویدیو جلسه چهارم جهت تسلط بر ابهامات صفر صفرم' },
          topicId: { type: 'string', nullable: true, example: 'topic_calc_limits' },
          lessonId: { type: 'string', nullable: true, example: 'lesson_102' },
          startSeconds: { type: 'integer', nullable: true, example: 720 },
          endSeconds: { type: 'integer', nullable: true, example: 1080 },
          pdfPageNumber: { type: 'integer', nullable: true, example: 45 },
          practiceQuestionCount: { type: 'integer', nullable: true, example: 5 },
          isCompleted: { type: 'boolean', example: false },
          scheduledAt: { type: 'string', format: 'date-time', nullable: true },
          microLesson: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', example: 'ml_101' },
              topicId: { type: 'string', example: 'topic_calc_limits' },
              title: { type: 'string', example: 'هم‌ارزی برنولی در توابع مثلثاتی' },
              summary: { type: 'string', example: 'زمانی که x به صفر میل می‌کند...' },
              keyTakeaway: { type: 'string', example: 'در جملات جبری هم‌ارزی‌ها با مرتبه پایین‌تر معتبر نیستند.' },
              estimatedReadMinutes: { type: 'integer', example: 3 },
              formulaOrCode: { type: 'string', nullable: true, example: 'sin(x) ~ x - x^3/6' },
              isCompleted: { type: 'boolean', example: false },
            },
          },
        },
      },
      RemedialDashboardResponse: {
        type: 'object',
        required: ['overallMasteryScore', 'topicMasteries', 'interventions', 'heatmapItems'],
        properties: {
          overallMasteryScore: { type: 'number', minimum: 0, maximum: 100, example: 74.5 },
          predictedScore: { type: 'number', minimum: 0, maximum: 100, nullable: true, example: 82.0 },
          topicMasteries: {
            type: 'array',
            items: {
              type: 'object',
              required: ['topicId', 'topicName', 'masteryLevel', 'masteryScore'],
              properties: {
                topicId: { type: 'string', example: 'topic_calc_limits' },
                topicName: { type: 'string', example: 'حد و پیوستگی' },
                masteryLevel: { $ref: '#/components/schemas/MasteryLevel' },
                masteryScore: { type: 'number', minimum: 0, maximum: 100, example: 65.0 },
                lastUpdated: { type: 'string', format: 'date-time' },
                practiceCount: { type: 'integer', example: 12 },
                isPassedReassessment: { type: 'boolean', example: false },
                reassessmentScore: { type: 'number', nullable: true, example: 72.0 },
                subject: { type: 'string', example: 'ریاضیات تجربی' },
                totalQuestions: { type: 'integer', example: 20 },
                correctQuestions: { type: 'integer', example: 13 },
              },
            },
          },
          interventions: {
            type: 'array',
            items: { $ref: '#/components/schemas/RemedialInterventionCard' },
          },
          heatmapItems: {
            type: 'array',
            items: {
              type: 'object',
              required: ['topicId', 'topicName', 'masteryLevel', 'errorRate', 'masteryScore'],
              properties: {
                topicId: { type: 'string', example: 'topic_calc_limits' },
                topicName: { type: 'string', example: 'حد و پیوستگی' },
                subject: { type: 'string', example: 'ریاضیات تجربی' },
                errorRate: { type: 'number', minimum: 0, maximum: 1, example: 0.35 },
                masteryScore: { type: 'number', minimum: 0, maximum: 100, example: 65.0 },
                masteryLevel: { $ref: '#/components/schemas/MasteryLevel' },
                mistakeCount: { type: 'integer', example: 7 },
                suggestedRemedialActionId: { type: 'string', nullable: true, example: 'act_482910' },
              },
            },
          },
          pendingReassessments: { type: 'integer', example: 2 },
        },
      },
      RemedialReassessRequest: {
        type: 'object',
        required: ['topicId', 'answers'],
        properties: {
          topicId: { type: 'string', example: 'topic_calc_limits' },
          answers: {
            type: 'array',
            items: {
              type: 'object',
              required: ['questionId', 'selectedOptionIndex'],
              properties: {
                questionId: { type: 'string', example: 'rq_01' },
                selectedOptionIndex: { type: 'integer', example: 2 },
              },
            },
          },
          timeSpentSeconds: { type: 'integer', nullable: true, example: 180 },
        },
      },
      RemedialReassessResponse: {
        type: 'object',
        required: ['topicId', 'totalQuestions', 'correctAnswers', 'scorePercent', 'passed', 'newMasteryLevel', 'newMasteryScore', 'submittedAt', 'xpAwarded'],
        properties: {
          topicId: { type: 'string', example: 'topic_calc_limits' },
          totalQuestions: { type: 'integer', example: 5 },
          correctAnswers: { type: 'integer', example: 4 },
          scorePercent: { type: 'number', minimum: 0, maximum: 100, example: 80.0 },
          passed: { type: 'boolean', example: true },
          newMasteryLevel: { $ref: '#/components/schemas/MasteryLevel' },
          newMasteryScore: { type: 'number', minimum: 0, maximum: 100, example: 85.0 },
          submittedAt: { type: 'string', format: 'date-time' },
          oldMasteryLevel: { $ref: '#/components/schemas/MasteryLevel', nullable: true },
          xpAwarded: { type: 'integer', example: 75 },
          feedback: { type: 'string', nullable: true, example: 'آفرین! تسلط شما به حد و پیوستگی تثبیت شد.' },
        },
      },

      // ----------------------------------------------------
      // CHAT & MESSAGING SCHEMAS
      // ----------------------------------------------------
      ChatMessageItem: {
        type: 'object',
        required: ['id', 'roomId', 'senderId', 'senderName', 'isFromMe', 'type', 'content', 'status', 'createdAt'],
        properties: {
          id: { type: 'string', example: 'msg_987123' },
          roomId: { type: 'string', example: 'room_123' },
          senderId: { type: 'string', example: 'user_456' },
          senderName: { type: 'string', example: 'علی رضایی' },
          senderAvatar: { type: 'string', nullable: true, example: 'https://cdn.jahat.ir/avatars/user_456.jpg' },
          isFromMe: { type: 'boolean', example: true },
          type: { $ref: '#/components/schemas/ChatMessageType' },
          content: { type: 'string', example: 'لطفاً راه حل سوال ۳ آزمون را توضیح دهید.' },
          mediaUrl: { type: 'string', nullable: true, example: 'https://cdn.jahat.ir/voice/audio_102.m4a' },
          fileName: { type: 'string', nullable: true, example: 'solution_q3.pdf' },
          fileSizeBytes: { type: 'integer', nullable: true, example: 2048576 },
          audioDurationSec: { type: 'integer', nullable: true, example: 42 },
          waveformSamples: {
            type: 'array',
            nullable: true,
            items: { type: 'number' },
            description: 'Normalized audio amplitude samples (0.0 to 1.0) for Telegram-style waveform rendering',
          },
          replyToMessageId: { type: 'string', nullable: true, example: 'msg_987110' },
          replyToMessageSnippet: { type: 'string', nullable: true, example: 'پاسخ تست ۳ را بررسی کنید' },
          status: { $ref: '#/components/schemas/ChatMessageStatus' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      ChatRoomSummary: {
        type: 'object',
        required: ['id', 'title', 'type', 'unreadCount', 'updatedAt'],
        properties: {
          id: { type: 'string', example: 'room_123' },
          title: { type: 'string', example: 'گروه رفع اشکال حسابان ۱' },
          subtitle: { type: 'string', nullable: true, example: 'استاد احمدی: تمرینات جدید بارگذاری شد' },
          avatarUrl: { type: 'string', nullable: true, example: 'https://cdn.jahat.ir/avatars/room_123.jpg' },
          type: { $ref: '#/components/schemas/ChatRoomType' },
          unreadCount: { type: 'integer', example: 2 },
          isOnline: { type: 'boolean', nullable: true, example: true },
          lastMessage: { $ref: '#/components/schemas/ChatMessageItem', nullable: true },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      SendChatMessageRequest: {
        type: 'object',
        required: ['content'],
        properties: {
          type: { $ref: '#/components/schemas/ChatMessageType', default: 'TEXT' },
          content: { type: 'string', example: 'سلام، این پاسخ سوال تمرینی است.' },
          mediaUrl: { type: 'string', nullable: true },
          fileName: { type: 'string', nullable: true },
          fileSizeBytes: { type: 'integer', nullable: true },
          audioDurationSec: { type: 'integer', nullable: true },
          waveformSamples: {
            type: 'array',
            nullable: true,
            items: { type: 'number' },
          },
          replyToMessageId: { type: 'string', nullable: true },
        },
      },
      ChatMessagesResponse: {
        type: 'object',
        required: ['roomId', 'messages'],
        properties: {
          roomId: { type: 'string', example: 'room_123' },
          messages: {
            type: 'array',
            items: { $ref: '#/components/schemas/ChatMessageItem' },
          },
          hasMore: { type: 'boolean', example: false },
          nextCursor: { type: 'string', nullable: true },
          total: { type: 'integer', nullable: true, example: 48 },
        },
      },
      MarkMessageReadResponse: {
        type: 'object',
        required: ['messageId', 'roomId', 'status', 'readAt'],
        properties: {
          messageId: { type: 'string', example: 'msg_987123' },
          roomId: { type: 'string', example: 'room_123' },
          status: { type: 'string', example: 'READ' },
          readAt: { type: 'string', format: 'date-time' },
        },
      },

      // ----------------------------------------------------
      // GAMIFICATION & PET COMPANION SCHEMAS
      // ----------------------------------------------------
      GamificationProfileResponse: {
        type: 'object',
        required: ['totalXp', 'currentLevel', 'levelMinXp', 'levelMaxXp', 'streakDays', 'isStreakActiveToday', 'gems', 'coins', 'leagueTier', 'totalCompletedLessons', 'totalDefeatedBosses', 'unlockedAchievements'],
        properties: {
          totalXp: { type: 'integer', example: 1450 },
          currentLevel: { type: 'integer', example: 8 },
          levelMinXp: { type: 'integer', example: 1400 },
          levelMaxXp: { type: 'integer', example: 1600 },
          streakDays: { type: 'integer', example: 14 },
          isStreakActiveToday: { type: 'boolean', example: true },
          gems: { type: 'integer', example: 45 },
          coins: { type: 'integer', example: 320 },
          leagueTier: { $ref: '#/components/schemas/LeagueTier' },
          rank: { type: 'integer', nullable: true, example: 5 },
          totalCompletedLessons: { type: 'integer', example: 42 },
          totalDefeatedBosses: { type: 'integer', example: 3 },
          unlockedAchievements: {
            type: 'array',
            items: { type: 'string' },
            example: ['FIRST_EXAM', 'STREAK_7_DAYS', 'BOSS_SLAYER'],
          },
          lastActiveDate: { type: 'string', format: 'date-time', nullable: true },
          achievementCatalog: {
            type: 'array',
            items: { $ref: '#/components/schemas/AchievementDefinition' },
          },
        },
      },
      AchievementDefinition: {
        type: 'object',
        required: ['id', 'code', 'title', 'description', 'icon', 'color', 'xpReward', 'gemsReward', 'conditionType', 'conditionValue', 'isActive', 'order', 'isUnlocked'],
        properties: {
          id: { type: 'string', example: 'clx123' },
          code: { type: 'string', example: 'FIRST_EXAM' },
          title: { type: 'string', example: 'اولین آزمون' },
          description: { type: 'string', example: 'شرکت در اولین آزمون' },
          icon: { type: 'string', example: 'quiz_rounded' },
          color: { type: 'string', example: '#3B82F6' },
          xpReward: { type: 'integer', example: 50 },
          gemsReward: { type: 'integer', example: 5 },
          conditionType: { type: 'string', example: 'EXAMS_COMPLETED' },
          conditionValue: { type: 'integer', example: 1 },
          isActive: { type: 'boolean', example: true },
          order: { type: 'integer', example: 1 },
          isUnlocked: { type: 'boolean', example: false },
          unlockedAt: { type: 'string', format: 'date-time', nullable: true },
        },
      },
      AchievementsListResponse: {
        type: 'object',
        required: ['achievements'],
        properties: {
          achievements: {
            type: 'array',
            items: { $ref: '#/components/schemas/AchievementDefinition' },
          },
        },
      },
      PetCompanionState: {
        type: 'object',
        required: ['id', 'name', 'stage', 'mood', 'level', 'currentXp', 'requiredXpForNextStage', 'lastInteractedAt'],
        properties: {
          id: { type: 'string', example: 'pet_user_456' },
          name: { type: 'string', example: 'جهت‌یار' },
          stage: { $ref: '#/components/schemas/PetEvolutionStage' },
          mood: { $ref: '#/components/schemas/PetMood' },
          level: { type: 'integer', example: 3 },
          currentXp: { type: 'integer', example: 280 },
          requiredXpForNextStage: { type: 'integer', example: 600 },
          hungerLevel: { type: 'integer', minimum: 0, maximum: 100, nullable: true, example: 25 },
          energy: { type: 'integer', minimum: 0, maximum: 100, nullable: true, example: 85 },
          activeSkin: { type: 'string', nullable: true, example: 'cyber_gold' },
          activeHat: { type: 'string', nullable: true, example: 'wizard_hat' },
          lastInteractedAt: { type: 'string', format: 'date-time' },
        },
      },
      PetInteractRequest: {
        type: 'object',
        required: ['action'],
        properties: {
          action: { $ref: '#/components/schemas/PetAction' },
          intensity: { type: 'integer', nullable: true, example: 1 },
          newMood: { $ref: '#/components/schemas/PetMood', nullable: true },
          bonusXp: { type: 'integer', nullable: true, example: 15 },
          skin: { type: 'string', nullable: true, example: 'cyber_gold' },
          hat: { type: 'string', nullable: true, example: 'wizard_hat' },
        },
      },
      PetInteractResponse: {
        type: 'object',
        required: ['pet', 'xpEarned'],
        properties: {
          pet: { $ref: '#/components/schemas/PetCompanionState' },
          xpEarned: { type: 'integer', example: 15 },
          message: { type: 'string', nullable: true, example: 'جهت‌یار از تعامل با شما انرژی گرفت!' },
        },
      },
      LeaderboardEntry: {
        type: 'object',
        required: ['rank', 'userId', 'name', 'xp', 'streak', 'isMe'],
        properties: {
          rank: { type: 'integer', example: 1 },
          userId: { type: 'string' },
          name: { type: 'string', example: 'آروش (دانش‌آموز)' },
          avatarUrl: { type: 'string', nullable: true },
          xp: { type: 'integer', example: 680 },
          streak: { type: 'integer', example: 14 },
          isMe: { type: 'boolean', example: true },
        },
      },
      LeaderboardResponse: {
        type: 'object',
        required: ['period', 'entries', 'myRank'],
        properties: {
          period: { type: 'string', enum: ['weekly', 'all_time'], example: 'weekly' },
          entries: {
            type: 'array',
            items: { $ref: '#/components/schemas/LeaderboardEntry' },
          },
          myRank: { type: 'integer', nullable: true, example: 2 },
        },
      },

      // ----------------------------------------------------
      // OFFLINE SYNC SCHEMAS
      // ----------------------------------------------------
      SyncBatchRequest: {
        type: 'object',
        properties: {
          pendingExams: {
            type: 'array',
            description: 'Queued offline exam submissions',
            items: {
              type: 'object',
              required: ['id', 'examId', 'answers'],
              properties: {
                id: { type: 'string', example: 'pending_sub_101' },
                examId: { type: 'string', example: 'exam_202' },
                answers: { type: 'array', items: { type: 'object' } },
                paperAttachmentUrl: { type: 'string', nullable: true },
                timeSpentSeconds: { type: 'integer', nullable: true, example: 1200 },
                submissionToken: { type: 'string', nullable: true },
                createdAt: { type: 'string', format: 'date-time' },
              },
            },
          },
          nodeProgress: {
            type: 'array',
            description: 'Offline roadmap node progression records',
            items: {
              type: 'object',
              required: ['nodeId', 'status'],
              properties: {
                nodeId: { type: 'string', example: 'node_video_04' },
                status: { $ref: '#/components/schemas/NodeProgressStatus' },
                score: { type: 'number', nullable: true, example: 95.0 },
                stars: { type: 'integer', example: 3 },
                attempts: { type: 'integer', example: 1 },
                completedAt: { type: 'string', format: 'date-time', nullable: true },
              },
            },
          },
          watchProgress: {
            type: 'array',
            description: 'Offline video playback telemetry records',
            items: { $ref: '#/components/schemas/TrackLessonProgressRequest' },
          },
        },
      },
      SyncBatchResponse: {
        type: 'object',
        required: ['syncedExams', 'syncedNodes', 'syncedWatchProgress', 'failedCount', 'timestamp'],
        properties: {
          syncedExams: { type: 'integer', example: 2 },
          syncedNodes: { type: 'integer', example: 5 },
          syncedWatchProgress: { type: 'integer', example: 8 },
          syncedChats: { type: 'integer', nullable: true, example: 3 },
          syncedRemedial: { type: 'integer', nullable: true, example: 1 },
          totalSynced: { type: 'integer', nullable: true, example: 19 },
          failedCount: { type: 'integer', example: 0 },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              required: ['resource', 'id', 'error'],
              properties: {
                resource: { type: 'string', example: 'pendingExams' },
                id: { type: 'string', example: 'pending_sub_101' },
                error: { type: 'string', example: 'Exam already finalized' },
              },
            },
          },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      SyncStatusResponse: {
        type: 'object',
        required: ['serverTimestamp', 'lastSyncAt', 'pendingChangesOnServer'],
        properties: {
          serverTimestamp: { type: 'string', format: 'date-time' },
          lastSyncAt: { type: 'string', format: 'date-time', nullable: true },
          pendingChangesOnServer: { type: 'boolean', example: false },
          recommendedSyncIntervalSeconds: { type: 'integer', nullable: true, example: 300 },
        },
      },
      TinyAsrLidModel: {
        type: 'object',
        required: ['id', 'version', 'sizeBytes', 'sha256', 'url', 'compression'],
        properties: {
          id: { type: 'string', example: 'tinylid' },
          version: { type: 'string', example: '1' },
          sizeBytes: { type: 'integer', example: 3878012 },
          sha256: { type: 'string', example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
          url: { type: 'string', format: 'uri', example: 'https://cdn.jahatedu.ir/tinyasr/v1/tinylid.bin.gz' },
          compression: { type: 'string', enum: ['gzip', 'none'], example: 'gzip' },
        },
      },
      TinyAsrLanguageModel: {
        type: 'object',
        required: [
          'code',
          'packId',
          'nameEn',
          'nameNative',
          'script',
          'isRtl',
          'version',
          'sizeBytes',
          'sha256',
          'url',
          'compression',
        ],
        properties: {
          code: { type: 'string', example: 'fa' },
          packId: { type: 'string', example: 'fa' },
          nameEn: { type: 'string', example: 'Persian' },
          nameNative: { type: 'string', example: 'فارسی' },
          script: { type: 'string', example: 'Arabic' },
          isRtl: { type: 'boolean', example: true },
          version: { type: 'string', example: '2' },
          sizeBytes: { type: 'integer', example: 35815700 },
          sha256: { type: 'string', example: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
          url: { type: 'string', format: 'uri', example: 'https://cdn.jahatedu.ir/tinyasr/v1/models/fa.tzf.gz' },
          compression: { type: 'string', enum: ['gzip', 'none'], example: 'gzip' },
          werFleurs: { type: 'number', example: 5.5 },
          cerFleurs: { type: 'number', example: 1.9 },
        },
      },
      TinyAsrManifest: {
        type: 'object',
        required: ['manifestVersion', 'engineVersion', 'updatedAt', 'lidModel', 'models'],
        properties: {
          manifestVersion: { type: 'string', example: '2026.12.1' },
          engineVersion: { type: 'string', example: 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84' },
          updatedAt: { type: 'string', format: 'date-time', example: '2026-12-30T08:00:00Z' },
          lidModel: { $ref: '#/components/schemas/TinyAsrLidModel' },
          vadModel: { $ref: '#/components/schemas/TinyAsrLidModel' },
          paraModel: { $ref: '#/components/schemas/TinyAsrLidModel' },
          models: {
            type: 'array',
            items: { $ref: '#/components/schemas/TinyAsrLanguageModel' },
          },
        },
      },
    },
  },

  // =========================================================================
  // PATHS / ENDPOINTS
  // =========================================================================
  paths: {
    // ----------------------------------------------------
    // AUTHENTICATION
    // ----------------------------------------------------
    '/api/v1/auth/send-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Send OTP code to mobile',
        description: 'Generates and dispatches a short-lived 5-digit verification code via SMS (Melipayamak or Bale) to the specified Iranian mobile number.',
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/SendOtpRequest'),
        },
        responses: {
          200: {
            description: 'OTP code successfully generated and dispatched',
            content: jsonContent('#/components/schemas/SendOtpResponse'),
          },
          400: errorResponses[400],
          500: errorResponses[500],
        },
      },
    },
    '/api/v1/auth/verify-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Verify OTP code and issue JWT session token',
        description: 'Validates the submitted OTP against the database/cache. On success, registers a trusted device session, sets an HTTP-only cookie, and returns a signed JWT bearer token.',
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/VerifyOtpRequest'),
        },
        responses: {
          200: {
            description: 'Authentication successful; session token issued',
            content: jsonContent('#/components/schemas/VerifyOtpResponse'),
          },
          400: errorResponses[400],
          500: errorResponses[500],
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout user and revoke active session',
        description: 'Invalidates the current session token in Redis and removes the authentication cookie.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Session revoked successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/auth/session': {
      get: {
        tags: ['Auth'],
        summary: 'Get active user session profile',
        description: 'Returns the identity and role payload extracted from the validated JWT bearer token.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Active session payload returned',
            content: jsonContent('#/components/schemas/SessionResponse'),
          },
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // USERS & DEVICES
    // ----------------------------------------------------
    '/api/v1/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get current user full profile',
        description: 'Retrieves complete profile data including earned certificates, course enrollments, and recent orders for the authenticated user.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Full user profile information',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['user'],
                  properties: { user: { $ref: '#/components/schemas/UserProfile' } },
                },
              },
            },
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update current user profile info',
        description: 'Updates display name and avatar URL for the current user.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateProfileRequest'),
        },
        responses: {
          200: {
            description: 'Updated profile returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['user'],
                  properties: { user: { $ref: '#/components/schemas/UserSummary' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/users': {
      get: {
        tags: ['Users'],
        summary: 'Admin list all users with pagination and search',
        description: 'Returns a paginated list of registered users with optional role filtering and full-text search by name or mobile number.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 }, description: 'Page number' },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 }, description: 'Items per page' },
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Search term for name or mobile' },
          { name: 'role', in: 'query', schema: { $ref: '#/components/schemas/UserRole' }, description: 'Filter by user role' },
        ],
        responses: {
          200: {
            description: 'Paginated user records',
            content: jsonContent('#/components/schemas/UserListResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/users/{id}/role': {
      patch: {
        tags: ['Users'],
        summary: 'Admin update user role',
        description: 'Assigns a new RBAC role to the specified user account.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'User CUID' },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateUserRoleRequest'),
        },
        responses: {
          200: {
            description: 'Role updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['user'],
                  properties: { user: { $ref: '#/components/schemas/UserSummary' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/devices': {
      get: {
        tags: ['Users'],
        summary: 'List trusted devices & active sessions',
        description: 'Returns all hardware device fingerprints and sessions registered for the authenticated account.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'List of registered device sessions',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['devices'],
                  properties: {
                    devices: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/DeviceSession' },
                    },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // COURSES & CURRICULUM
    // ----------------------------------------------------
    '/api/v1/courses': {
      get: {
        tags: ['Courses'],
        summary: 'List published courses with filters',
        description: 'Returns catalog of courses available for enrollment with category and grade filtering.',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'categoryId', in: 'query', schema: { type: 'string' } },
          { name: 'gradeId', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Paginated list of courses',
            content: jsonContent('#/components/schemas/CourseListResponse'),
          },
        },
      },
      post: {
        tags: ['Courses'],
        summary: 'Create course (Admin / SuperWriter)',
        description: 'Creates a new course entity and associated base product record.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateCourseRequest'),
        },
        responses: {
          201: {
            description: 'Course created successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['course'],
                  properties: { course: { $ref: '#/components/schemas/CourseDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/courses/{idOrSlug}': {
      get: {
        tags: ['Courses'],
        summary: 'Get course details with chapters and lessons',
        description: 'Fetches detailed course syllabus, video chapters, previews, and instructor details by ID or URL slug.',
        parameters: [
          { name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' }, description: 'Course CUID or unique slug' },
        ],
        responses: {
          200: {
            description: 'Course details returned',
            content: jsonContent('#/components/schemas/CourseDetailResponse'),
          },
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/courses/{id}': {
      put: {
        tags: ['Courses'],
        summary: 'Update course info',
        description: 'Modifies course metadata, pricing, description, and thumbnail.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateCourseRequest'),
        },
        responses: {
          200: {
            description: 'Course updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['course'],
                  properties: { course: { $ref: '#/components/schemas/CourseDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
      delete: {
        tags: ['Courses'],
        summary: 'Delete course (Admin only)',
        description: 'Permanently deletes the course and associated product structure.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Course deleted successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/courses/{id}/curriculum': {
      post: {
        tags: ['Courses'],
        summary: 'Batch replace/update chapters and lessons for a course',
        description: 'Atomic batch replacement of course chapters and lessons with ordering and preview flags.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CurriculumBatchRequest'),
        },
        responses: {
          200: {
            description: 'Updated curriculum tree',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['course'],
                  properties: { course: { $ref: '#/components/schemas/CourseDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/courses/{id}/enroll': {
      post: {
        tags: ['Courses'],
        summary: 'Enroll current user in course',
        description: 'Enrolls student into the course. For free courses, grants instant access; for paid courses, creates an order in PENDING status.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Enrollment initiated or completed',
            content: jsonContent('#/components/schemas/EnrollResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },

    // ----------------------------------------------------
    // VISUAL ROADMAP BUILDER & NODES
    // ----------------------------------------------------
    '/api/v1/courses/{courseId}/roadmap': {
      get: {
        tags: ['Roadmap'],
        summary: 'Get course visual roadmap with all nodes',
        description:
          'Returns the 2D canvas coordinates, unlock conditions, connected lessons, and boss battles for the course roadmap. An unpublished roadmap is returned only to ADMIN / SUPER_WRITER (preview); every other caller gets 404 ROADMAP_NOT_FOUND.',
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Roadmap graph returned',
            content: jsonContent('#/components/schemas/RoadmapResponse'),
          },
          404: {
            description: 'ROADMAP_NOT_FOUND - no roadmap, or unpublished and the caller is not ADMIN / SUPER_WRITER',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['error'],
                  properties: { error: { type: 'string', enum: ['ROADMAP_NOT_FOUND'] }, message: { type: 'string' } },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Roadmap'],
        summary: 'Batch save or update course roadmap & nodes',
        description: 'Atomically creates or replaces the entire visual roadmap node graph and canvas view state.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/RoadmapBatchUpsertRequest'),
        },
        responses: {
          200: {
            description: 'Roadmap saved successfully',
            content: jsonContent('#/components/schemas/RoadmapResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/courses/{courseId}/roadmap/auto-generate': {
      post: {
        tags: ['Roadmap'],
        summary: 'Auto-generate Duolingo-style roadmap graph from curriculum',
        description: 'Automatically analyzes course chapters, lessons, and exams to build an optimized 2D learning path with gamified checkpoints and boss encounters.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: false,
          content: jsonContent('#/components/schemas/RoadmapAutoGenerateRequest'),
        },
        responses: {
          200: {
            description: 'Auto-generated roadmap graph',
            content: jsonContent('#/components/schemas/RoadmapResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/courses/{courseId}/roadmap/publish': {
      post: {
        tags: ['Roadmap'],
        summary: 'Publish or unpublish roadmap for students',
        description:
          'Toggles public visibility of the course learning roadmap. This is the only way a roadmap becomes published: batch save and auto-generate always produce a draft. Publishing a roadmap with zero nodes is rejected with 400 EMPTY_ROADMAP.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/RoadmapPublishRequest'),
        },
        responses: {
          200: {
            description: 'Publish state updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'isPublished'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    isPublished: { type: 'boolean', example: true },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
          400: {
            description: 'EMPTY_ROADMAP - publishing a roadmap with zero nodes is rejected',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'error'],
                  properties: {
                    success: { type: 'boolean', enum: [false] },
                    error: { type: 'string', enum: ['EMPTY_ROADMAP'] },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/courses/{courseId}/roadmap/nodes/{nodeId}/unlock': {
      post: {
        tags: ['Roadmap'],
        summary: 'Unlock a MANUAL_BY_ADMIN roadmap node for a learner',
        description:
          'The only way a MANUAL_BY_ADMIN node opens. ADMIN or SUPER_WRITER with courses.access. The node must belong to the course roadmap. An unlock only opens a node: one the learner already completed keeps its completion.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'nodeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/RoadmapNodeUnlockRequest'),
        },
        responses: {
          200: {
            description: 'Node unlocked for the learner',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'progress'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    progress: { $ref: '#/components/schemas/UserRoadmapProgress' },
                  },
                },
              },
            },
          },
          400: {
            description: 'NODE_NOT_MANUALLY_UNLOCKABLE - the node unlockType is not MANUAL_BY_ADMIN (or userId is missing)',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'error'],
                  properties: {
                    success: { type: 'boolean', enum: [false] },
                    error: { type: 'string', enum: ['NODE_NOT_MANUALLY_UNLOCKABLE'] },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: {
            description: 'NODE_NOT_FOUND - no such node in this course roadmap',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'error'],
                  properties: {
                    success: { type: 'boolean', enum: [false] },
                    error: { type: 'string', enum: ['NODE_NOT_FOUND'] },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/courses/{courseId}/roadmap/nodes/{nodeId}/complete': {
      post: {
        tags: ['Roadmap'],
        summary: 'Mark a roadmap node completed for the current user, verified server-side',
        description:
          'Verifies the node is AVAILABLE or IN_PROGRESS for the caller and, for exam nodes, that a passing ExamSubmission exists. score and stars are derived from that evidence; body values are accepted for compatibility and ignored. Rewards are granted only on the transition into COMPLETED.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'nodeId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  score: { type: 'number', minimum: 0, maximum: 100, description: 'Ignored; derived from evidence' },
                  stars: { type: 'number', minimum: 0, maximum: 3, description: 'Ignored; derived from evidence' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Node completed (or already completed: rewards are zero)',
            content: jsonContent('#/components/schemas/CompleteRoadmapNodeResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
          409: {
            description:
              'NODE_LOCKED (node not unlocked) or NODE_NOT_PASSED (exam node without a passing submission). Nothing is written and no reward is granted.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'error'],
                  properties: {
                    success: { type: 'boolean', enum: [false] },
                    error: { type: 'string', enum: ['NODE_LOCKED', 'NODE_NOT_PASSED'] },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/courses/{courseId}/roadmap/progress': {
      get: {
        tags: ['Roadmap'],
        summary: 'Get authenticated user roadmap progression',
        description:
          'Returns unlocked/completed states, star ratings, and XP scores for each node on the roadmap for the logged in student. An unpublished roadmap is 404 ROADMAP_NOT_FOUND unless the caller is ADMIN / SUPER_WRITER.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Student roadmap progress payload',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['userRoadmap'],
                  properties: { userRoadmap: { $ref: '#/components/schemas/UserRoadmapProgress' } },
                },
              },
            },
          },
          401: errorResponses[401],
          404: {
            description: 'ROADMAP_NOT_FOUND - no roadmap, or unpublished and the caller is not ADMIN / SUPER_WRITER',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['error'],
                  properties: { error: { type: 'string', enum: ['ROADMAP_NOT_FOUND'] }, message: { type: 'string' } },
                },
              },
            },
          },
        },
      },
    },

    // ----------------------------------------------------
    // EXAMS & BOSS BATTLES
    // ----------------------------------------------------
    '/api/v1/exams': {
      get: {
        tags: ['Exams'],
        summary: 'List assessments and boss battle exams',
        description: 'Returns list of course exams filtered by difficulty, type, and course ID.',
        parameters: [
          { name: 'courseId', in: 'query', schema: { type: 'string' } },
          { name: 'type', in: 'query', schema: { $ref: '#/components/schemas/ExamType' } },
          { name: 'difficulty', in: 'query', schema: { $ref: '#/components/schemas/ExamDifficulty' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Paginated exam list',
            content: jsonContent('#/components/schemas/ExamListResponse'),
          },
        },
      },
      post: {
        tags: ['Exams'],
        summary: 'Create exam or boss battle encounter',
        description: 'Creates an exam entity, rubric, question items, and optional boss battle metadata.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateExamRequest'),
        },
        responses: {
          201: {
            description: 'Exam created successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['exam'],
                  properties: { exam: { $ref: '#/components/schemas/ExamDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/exams/{id}': {
      get: {
        tags: ['Exams'],
        summary: 'Get exam details and questions',
        description: 'Fetches exam configuration, duration, passing requirements, and questions.',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Exam details returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['exam'],
                  properties: { exam: { $ref: '#/components/schemas/ExamDetail' } },
                },
              },
            },
          },
          404: errorResponses[404],
        },
      },
      put: {
        tags: ['Exams'],
        summary: 'Update exam and questions',
        description: 'Modifies exam questions, rubrics, duration, and boss attributes.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateExamRequest'),
        },
        responses: {
          200: {
            description: 'Exam updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['exam'],
                  properties: { exam: { $ref: '#/components/schemas/ExamDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
      delete: {
        tags: ['Exams'],
        summary: 'Delete exam',
        description: 'Permanently deletes the exam and all its questions.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Exam deleted successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/exams/{id}/start': {
      post: {
        tags: ['Exams'],
        summary: 'Start an exam session for student',
        description: 'Initializes a new submission record, assigns boss/difficulty if randomized, and starts countdown timer.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Exam session started',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['submissionId', 'examId', 'startedAt', 'durationMin'],
                  properties: {
                    submissionId: { type: 'string' },
                    examId: { type: 'string' },
                    durationMin: { type: 'integer' },
                    assignedBoss: { $ref: '#/components/schemas/PredefinedBossType', nullable: true },
                    assignedDiff: { $ref: '#/components/schemas/ExamDifficulty', nullable: true },
                    startedAt: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/exams/{id}/submit': {
      post: {
        tags: ['Exams'],
        summary: 'Submit answers for grading',
        description: 'Receives student responses, performs automated grading for objective questions, determines if boss was defeated, and computes earned XP.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/SubmitExamRequest'),
        },
        responses: {
          200: {
            description: 'Submission evaluated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['submission', 'result', 'totalScore', 'isPassed'],
                  properties: {
                    submission: { $ref: '#/components/schemas/ExamSubmissionDetail' },
                    result: { type: 'object', additionalProperties: true },
                    totalScore: { type: 'number' },
                    isPassed: { type: 'boolean' },
                    bossDefeated: { type: 'boolean' },
                    xpEarned: { type: 'integer' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/exams/submissions': {
      get: {
        tags: ['Exams'],
        summary: 'List exam submissions',
        description: 'Lists student exam submissions with optional filtering by exam, user, or status.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'examId', in: 'query', schema: { type: 'string' } },
          { name: 'userId', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/SubmissionStatus' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          200: {
            description: 'List of submissions',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['submissions', 'totalCount'],
                  properties: {
                    submissions: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/ExamSubmissionDetail' },
                    },
                    totalCount: { type: 'integer' },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/exams/submissions/{id}': {
      get: {
        tags: ['Exams'],
        summary: 'Get single submission with scores and feedback',
        description: 'Returns question answers, score breakdowns, and instructor commentary for a submission.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Submission details returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['submission'],
                  properties: {
                    submission: { $ref: '#/components/schemas/ExamSubmissionDetail' },
                    result: { type: 'object', additionalProperties: true },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/exams/submissions/{id}/grade': {
      post: {
        tags: ['Exams'],
        summary: 'Grade exam submission (Admin / Instructor)',
        description: 'Manually grades descriptive questions, modifies scores, and appends pedagogical feedback.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/GradeExamSubmissionRequest'),
        },
        responses: {
          200: {
            description: 'Submission graded successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['submission'],
                  properties: { submission: { $ref: '#/components/schemas/ExamSubmissionDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/exams/lessons/{lessonId}/quizzes': {
      get: {
        tags: ['Exams'],
        summary: 'Get all in-video quizzes for a lesson',
        description: 'Retrieves all video timestamp checkpoints where interactive multiple-choice questions pause playback.',
        parameters: [
          { name: 'lessonId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'List of in-video quizzes for lesson',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['quizzes'],
                  properties: {
                    quizzes: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/InVideoQuiz' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Exams'],
        summary: 'Create an in-video quiz checkpoint',
        description: 'Creates a checkpoint question bound to a specific second of the lesson video.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'lessonId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateInVideoQuizRequest'),
        },
        responses: {
          201: {
            description: 'Quiz checkpoint created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['quiz'],
                  properties: { quiz: { $ref: '#/components/schemas/InVideoQuiz' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/exams/quizzes/{quizId}/submit': {
      post: {
        tags: ['Exams'],
        summary: 'Submit in-video quiz answer',
        description: 'Checks answer correctness, awards XP, and records answer history for the student.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'quizId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/SubmitInVideoQuizRequest'),
        },
        responses: {
          200: {
            description: 'Quiz response evaluated',
            content: jsonContent('#/components/schemas/InVideoQuizSubmissionResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },

    // ----------------------------------------------------
    // POSTS & BLOG
    // ----------------------------------------------------
    '/api/v1/posts': {
      get: {
        tags: ['Posts'],
        summary: 'List published blog posts with pagination & filters',
        description: 'Returns published articles with category and tag filtering.',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'category', in: 'query', schema: { type: 'string' }, description: 'Category slug' },
          { name: 'tag', in: 'query', schema: { type: 'string' }, description: 'Tag slug' },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'List of published posts',
            content: jsonContent('#/components/schemas/PostListResponse'),
          },
        },
      },
      post: {
        tags: ['Posts'],
        summary: 'Create a new blog post',
        description: 'Creates a post. WRITER users create DRAFT articles; SUPER_WRITER and ADMIN can set status to PUBLISHED directly.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreatePostRequest'),
        },
        responses: {
          201: {
            description: 'Post created successfully',
            content: jsonContent('#/components/schemas/PostDetailResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/posts/{slugOrId}': {
      get: {
        tags: ['Posts'],
        summary: 'Get single blog post details',
        description: 'Returns post content, author details, categories, and tags by ID or slug.',
        parameters: [
          { name: 'slugOrId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Post details returned',
            content: jsonContent('#/components/schemas/PostDetailResponse'),
          },
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/posts/admin/all': {
      get: {
        tags: ['Posts'],
        summary: 'Admin list all posts (all statuses)',
        description: 'Lists all articles across DRAFT, PREVIEW, and PUBLISHED states for editorial management.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/PostStatus' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          200: {
            description: 'All post records',
            content: jsonContent('#/components/schemas/PostListResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/posts/internal/draft': {
      post: {
        tags: ['Posts'],
        summary: 'Scoped internal service endpoint to create AI-generated draft post',
        description: 'Restricted to internal AI services authenticated via X-Internal-Service-Key.',
        security: [{ internalKeyAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateInternalDraftPostRequest'),
        },
        responses: {
          201: {
            description: 'AI Draft post created',
            content: jsonContent('#/components/schemas/PostDetailResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/posts/{id}': {
      put: {
        tags: ['Posts'],
        summary: 'Update blog post',
        description: 'Updates article title, content, SEO meta tags, or publication status.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdatePostRequest'),
        },
        responses: {
          200: {
            description: 'Post updated successfully',
            content: jsonContent('#/components/schemas/PostDetailResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
      delete: {
        tags: ['Posts'],
        summary: 'Delete blog post (Admin only)',
        description: 'Permanently deletes post entity.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Post deleted successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/posts/categories': {
      get: {
        tags: ['Posts'],
        summary: 'List blog categories',
        description: 'Returns all blog categories.',
        responses: {
          200: {
            description: 'List of categories',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['categories'],
                  properties: {
                    categories: { type: 'array', items: { $ref: '#/components/schemas/Category' } },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/posts/tags': {
      get: {
        tags: ['Posts'],
        summary: 'List blog tags',
        description: 'Returns all blog tags.',
        responses: {
          200: {
            description: 'List of tags',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['tags'],
                  properties: {
                    tags: { type: 'array', items: { $ref: '#/components/schemas/Tag' } },
                  },
                },
              },
            },
          },
        },
      },
    },

    // ----------------------------------------------------
    // AI MULTI-AGENT CONTENT STUDIO
    // ----------------------------------------------------
    '/api/v1/admin/ai/runs': {
      get: {
        tags: ['AI Studio'],
        summary: 'List multi-agent blog generation runs',
        description: 'Returns list of autonomous blog generation pipelines with step statuses and token costs.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 15 } },
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/GenerationRunStatus' } },
          { name: 'type', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'List of generation runs',
            content: jsonContent('#/components/schemas/GenerationRunListResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
      post: {
        tags: ['AI Studio'],
        summary: 'Trigger new multi-agent content generation run',
        description: 'Starts the 15-step autonomous multi-agent article generation pipeline on BullMQ.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateGenerationRunRequest'),
        },
        responses: {
          201: {
            description: 'Generation run queued successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['run'],
                  properties: { run: { $ref: '#/components/schemas/GenerationRunDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/admin/ai/runs/{runId}': {
      get: {
        tags: ['AI Studio'],
        summary: 'Get generation run details and step states',
        description: 'Retrieves current progress percentage, tokens consumed, cost, and step outputs.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'runId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Generation run details',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['run'],
                  properties: { run: { $ref: '#/components/schemas/GenerationRunDetail' } },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/admin/ai/runs/{runId}/cancel': {
      post: {
        tags: ['AI Studio'],
        summary: 'Cancel active generation run',
        description: 'Terminates in-progress agent steps and halts queue worker execution.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'runId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Run cancelled successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/admin/ai/runs/{runId}/retry': {
      post: {
        tags: ['AI Studio'],
        summary: 'Retry failed generation run',
        description: 'Re-enqueues failed or cancelled steps.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'runId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Run re-queued for retry',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/admin/ai/runs/{runId}/events': {
      get: {
        tags: ['AI Studio'],
        summary: 'Poll or stream generation telemetry events',
        description: 'Returns real-time execution logs, model fallbacks, and step completion events.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'runId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Event logs returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['events'],
                  properties: {
                    events: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/GenerationEvent' },
                    },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/admin/ai/runs/{runId}/steps/{stepKey}/accept': {
      post: {
        tags: ['AI Studio'],
        summary: 'Accept human-in-the-loop review step',
        description: 'Approves an outline, research summary, or draft to unblock subsequent agent pipeline steps.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'runId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'stepKey', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Step approved successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },

    // ----------------------------------------------------
    // CORE API AI / TINYASR LOCAL STT
    // ----------------------------------------------------
    '/api/v1/ai/stt/models': {
      get: {
        tags: ['AI'],
        summary: 'Get TinyASR local STT model manifest',
        description:
          'Returns the versioned catalog of self-hosted TinyASR INT4 language packs and the optional TinyLID model with ETag and Cache-Control headers.',
        parameters: [
          {
            name: 'If-None-Match',
            in: 'header',
            required: false,
            description: 'Conditional ETag value from a previous response',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'TinyASR manifest JSON',
            headers: {
              ETag: {
                description: 'Strong SHA-256 ETag of the serialized manifest JSON',
                schema: { type: 'string' },
              },
              'Cache-Control': {
                description: 'Public caching directive',
                schema: { type: 'string', example: 'public, max-age=3600' },
              },
            },
            content: jsonContent('#/components/schemas/TinyAsrManifest'),
          },
          304: {
            description: 'Not Modified (matching ETag)',
          },
        },
      },
    },

    // ----------------------------------------------------
    // AI SERVICE (SYNCHRONOUS ENDPOINTS)
    // ----------------------------------------------------
    '/ai/v1/chat/stream': {
      post: {
        tags: ['AI Service'],
        summary: 'Streaming AI tutor chat with RAG context',
        description: 'Streams LLM responses with relevant course and lesson transcript chunks embedded as context.',
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/ChatStreamRequest'),
        },
        responses: {
          200: {
            description: 'Server-Sent Events (SSE) or chunked text stream',
            content: {
              'text/plain': {
                schema: { type: 'string' },
              },
            },
          },
          400: errorResponses[400],
          500: errorResponses[500],
        },
      },
    },
    '/ai/v1/quiz/generate': {
      post: {
        tags: ['AI Service'],
        summary: 'Generate structured educational quiz',
        description: 'Utilizes schema-constrained LLM generation to produce validated multiple-choice questions.',
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/QuizGenerateRequest'),
        },
        responses: {
          200: {
            description: 'Structured quiz object returned',
            content: jsonContent('#/components/schemas/QuizGenerateResponse'),
          },
          400: errorResponses[400],
          500: errorResponses[500],
        },
      },
    },
    '/ai/v1/exam/analyze': {
      post: {
        tags: ['AI Service'],
        summary: 'AI pedagogical exam submission diagnostic analysis',
        description: 'Performs deep diagnostic assessment of completed student exams, identifying misconception patterns and study prescriptions.',
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/ExamAnalyzeRequest'),
        },
        responses: {
          200: {
            description: 'Diagnostic analysis report',
            content: jsonContent('#/components/schemas/ExamAnalyzeResponse'),
          },
          400: errorResponses[400],
          500: errorResponses[500],
        },
      },
    },
    '/ai/v1/health': {
      get: {
        tags: ['AI Service'],
        summary: 'AI Service health check',
        description: 'Returns health status of AI microservice process.',
        responses: {
          200: {
            description: 'Service operational',
            content: jsonContent('#/components/schemas/HealthResponse'),
          },
        },
      },
    },

    // ----------------------------------------------------
    // MEDIA & TRANSCODING
    // ----------------------------------------------------
    '/api/v1/media/upload-url': {
      post: {
        tags: ['Media'],
        summary: 'Get signed upload URL or initialize media upload session',
        description: 'Creates a MediaAsset record in UPLOADING state and generates a presigned S3 PUT URL for direct chunked browser uploads.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/MediaUploadUrlRequest'),
        },
        responses: {
          200: {
            description: 'Presigned upload URL generated',
            content: jsonContent('#/components/schemas/MediaUploadUrlResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/media/assets/{id}/transcode': {
      patch: {
        tags: ['Media'],
        summary: 'Update video transcoding progress and HLS metadata',
        description: 'Webhook invoked by transcoder worker (FFmpeg) to update encoding progress, master playlist URL, resolutions, and poster thumbnails.',
        security: [{ internalKeyAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateTranscodeRequest'),
        },
        responses: {
          200: {
            description: 'Asset transcoding status updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['asset'],
                  properties: { asset: { $ref: '#/components/schemas/MediaAssetDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/media/assets': {
      get: {
        tags: ['Media'],
        summary: 'List all media assets',
        description: 'Admin overview of media library, storage usage, and transcoding states.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/VideoStatus' } },
        ],
        responses: {
          200: {
            description: 'Media asset list',
            content: jsonContent('#/components/schemas/MediaAssetListResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/media/assets/{id}': {
      get: {
        tags: ['Media'],
        summary: 'Get media asset details',
        description: 'Returns HLS playlist URLs, duration, and encoding resolutions.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Asset details returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['asset'],
                  properties: { asset: { $ref: '#/components/schemas/MediaAssetDetail' } },
                },
              },
            },
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
      delete: {
        tags: ['Media'],
        summary: 'Delete media asset',
        description: 'Deletes asset record and issues removal command to S3 storage bucket.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Media deleted',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/media/actions': {
      get: {
        tags: ['Media'],
        summary: 'List media action review requests',
        description: 'Lists pending delete/edit requests submitted by writers for admin review.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/WorkflowActionStatus' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          200: {
            description: 'List of media actions',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['actions', 'total'],
                  properties: {
                    actions: { type: 'array', items: { $ref: '#/components/schemas/MediaAction' } },
                    total: { type: 'integer' },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },

    // ----------------------------------------------------
    // ORDERS & PAYMENTS
    // ----------------------------------------------------
    '/api/v1/orders': {
      get: {
        tags: ['Orders & Payments'],
        summary: 'Get order history for current user',
        description: 'Returns invoice records, payment status, and course items for authenticated student.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'List of user orders',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['orders'],
                  properties: {
                    orders: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/OrderDetail' },
                    },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
        },
      },
      post: {
        tags: ['Orders & Payments'],
        summary: 'Create new order & initiate ZarinPal payment gateway',
        description: 'Applies discount coupon, calculates total, registers pending order, and returns Zarinpal gateway redirect URL.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateOrderRequest'),
        },
        responses: {
          201: {
            description: 'Order created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['order'],
                  properties: {
                    order: { $ref: '#/components/schemas/OrderDetail' },
                    paymentUrl: { type: 'string', example: 'https://zarinpal.com/pg/StartPay/A0000000000000' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/orders/{id}': {
      get: {
        tags: ['Orders & Payments'],
        summary: 'Get order details and payment tracking',
        description: 'Fetches single order invoice.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Order details returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['order'],
                  properties: { order: { $ref: '#/components/schemas/OrderDetail' } },
                },
              },
            },
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/coupons/validate': {
      post: {
        tags: ['Orders & Payments'],
        summary: 'Validate coupon discount code',
        description: 'Checks coupon validity, expiration, usage limits, and returns discount percentage.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/ValidateCouponRequest'),
        },
        responses: {
          200: {
            description: 'Coupon validation result',
            content: jsonContent('#/components/schemas/ValidateCouponResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/settings/payment/zarinpal/verify': {
      post: {
        tags: ['Orders & Payments'],
        summary: 'Verify ZarinPal transaction callback',
        description: 'Verifies transaction authority code with ZarinPal API, marks order as COMPLETED, and activates student course enrollment.',
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/ZarinpalVerifyRequest'),
        },
        responses: {
          200: {
            description: 'Payment verification outcome',
            content: jsonContent('#/components/schemas/ZarinpalVerifyResponse'),
          },
          400: errorResponses[400],
          500: errorResponses[500],
        },
      },
    },

    // ----------------------------------------------------
    // CERTIFICATES
    // ----------------------------------------------------
    '/api/v1/certificates/me': {
      get: {
        tags: ['Certificates'],
        summary: 'Get user earned certificates',
        description: 'Returns all verifiable course completion certificates issued to the authenticated student.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'List of earned certificates',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['certificates'],
                  properties: {
                    certificates: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/CertificateSummary' },
                    },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/certificates/verify/{certificateNo}': {
      get: {
        tags: ['Certificates'],
        summary: 'Public cryptographic certificate verification',
        description: 'Allows employers and institutions to verify student certificate authenticity using the unique certificate number.',
        parameters: [
          { name: 'certificateNo', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Certificate validity status',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['valid', 'certificate'],
                  properties: {
                    valid: { type: 'boolean', example: true },
                    certificate: { $ref: '#/components/schemas/CertificateSummary' },
                  },
                },
              },
            },
          },
          404: errorResponses[404],
        },
      },
    },

    // ----------------------------------------------------
    // COMMENTS
    // ----------------------------------------------------
    '/api/v1/comments': {
      get: {
        tags: ['Comments'],
        summary: 'List approved comments for a course, post, or lesson',
        description: 'Returns top-level discussion comments and approved threaded replies.',
        parameters: [
          { name: 'type', in: 'query', schema: { type: 'string', enum: ['course', 'post', 'product', 'learning', 'student'] } },
          { name: 'connectId', in: 'query', schema: { type: 'string' }, description: 'Target entity ID' },
          { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/WorkflowActionStatus', default: 'APPROVED' } },
        ],
        responses: {
          200: {
            description: 'Comments returned',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['comments'],
                  properties: {
                    comments: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/CommentDetail' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Comments'],
        summary: 'Add discussion comment or reply',
        description: 'Posts a comment. Defaults to PENDING status pending moderation.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['type', 'connectId', 'content'],
                properties: {
                  type: { type: 'string', enum: ['course', 'post', 'product', 'learning', 'student'] },
                  connectId: { type: 'string' },
                  content: { type: 'string', example: 'توضیحات این بخش بسیار کامل بود.' },
                  parentId: { type: 'string' },
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Comment created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['comment'],
                  properties: { comment: { $ref: '#/components/schemas/CommentDetail' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // ANALYTICS & LEARNING TELEMETRY
    // ----------------------------------------------------
    '/api/v1/analytics/progress/lesson': {
      post: {
        tags: ['Analytics'],
        summary: 'Record or update user lesson progress and watch time',
        description: 'Telemetry endpoint recording playback second and progress percentage. Automatically marks lesson complete when progress >= 90%.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/TrackLessonProgressRequest'),
        },
        responses: {
          200: {
            description: 'Progress recorded',
            content: jsonContent('#/components/schemas/LessonProgressResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/analytics/progress/course/{courseId}': {
      get: {
        tags: ['Analytics'],
        summary: 'Get current user progress for a course',
        description: 'Calculates aggregate course completion percentage across all chapters and lessons for authenticated user.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'courseId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Course completion metrics returned',
            content: jsonContent('#/components/schemas/CourseProgressResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/analytics/dashboard': {
      get: {
        tags: ['Analytics'],
        summary: 'Admin dashboard overview statistics',
        description: 'High-level business telemetry including total users, courses, orders, and recent transactions.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Overview metrics',
            content: jsonContent('#/components/schemas/DashboardMetricsResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },

    // ----------------------------------------------------
    // SETTINGS, MODEL MATRIX & MCP
    // ----------------------------------------------------
    '/api/v1/settings/public': {
      get: {
        tags: ['Settings'],
        summary: 'Get public site settings',
        description: 'Returns public institute configuration such as site title, description, and currency format.',
        responses: {
          200: {
            description: 'Public configuration settings',
            content: jsonContent('#/components/schemas/SettingsResponse'),
          },
        },
      },
    },
    '/api/v1/settings': {
      get: {
        tags: ['Settings'],
        summary: 'Get all system settings (Admin only)',
        description: 'Returns all system key-value configuration flags.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'All system settings',
            content: jsonContent('#/components/schemas/SettingsResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
      put: {
        tags: ['Settings'],
        summary: 'Update key-value system settings',
        description: 'Batch updates key-value settings.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateSettingsRequest'),
        },
        responses: {
          200: {
            description: 'Settings updated successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/settings/model-matrix': {
      get: {
        tags: ['Settings'],
        summary: 'Get AI Model Routing Matrix configurations',
        description: 'Returns primary models and fallback model lists for all AI generation tasks.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Model routing configurations',
            content: jsonContent('#/components/schemas/ModelMatrixResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/settings/model-matrix/{taskName}': {
      put: {
        tags: ['Settings'],
        summary: 'Update routing config for a specific AI task',
        description: 'Modifies primary model provider and failover models for a task.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'taskName', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateModelRoutingRequest'),
        },
        responses: {
          200: {
            description: 'Matrix entry updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['matrixEntry'],
                  properties: { matrixEntry: { $ref: '#/components/schemas/ModelRoutingConfig' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/admin/mcp': {
      get: {
        tags: ['Settings'],
        summary: 'List configured Model Context Protocol (MCP) servers',
        description: 'Lists all registered MCP servers available to AI agents.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'List of MCP servers',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['servers'],
                  properties: {
                    servers: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/McpServer' },
                    },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
      post: {
        tags: ['Settings'],
        summary: 'Register new MCP server',
        description: 'Registers an external or local SSE/stdio MCP server tool provider.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'type'],
                properties: {
                  name: { type: 'string' },
                  type: { type: 'string', enum: ['sse', 'stdio', 'http'] },
                  url: { type: 'string' },
                  command: { type: 'string' },
                  args: { type: 'array', items: { type: 'string' } },
                  env: { type: 'object' },
                  headers: { type: 'object' },
                  isEnabled: { type: 'boolean', default: true },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'MCP server created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['server'],
                  properties: { server: { $ref: '#/components/schemas/McpServer' } },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },

    // ----------------------------------------------------
    // NOTIFICATIONS
    // ----------------------------------------------------
    '/api/v1/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'Get user notifications and unread counter',
        description: 'Returns latest 50 notifications for the authenticated user.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'User notifications',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['notifications', 'unreadCount'],
                  properties: {
                    notifications: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/NotificationItem' },
                    },
                    unreadCount: { type: 'integer', example: 3 },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark single notification as read',
        description: 'Updates notification read flag to true.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Marked as read',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        summary: 'Mark all notifications as read',
        description: 'Marks all unread notifications of the user as read.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'All notifications marked as read',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // REMEDIAL LEARNING & INTERVENTIONS
    // ----------------------------------------------------
    '/api/v1/remedial/dashboard': {
      get: {
        tags: ['Remedial'],
        summary: 'Get remedial learning dashboard',
        description: 'Returns student mastery level, active AI intervention cards, and weakness heatmap.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Remedial dashboard data returned',
            content: jsonContent('#/components/schemas/RemedialDashboardResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/remedial/reassess': {
      post: {
        tags: ['Remedial'],
        summary: 'Submit answers for topic mastery reassessment quiz',
        description: 'Evaluates reassessment answers, updates student mastery score and level, and awards XP.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/RemedialReassessRequest'),
        },
        responses: {
          200: {
            description: 'Reassessment evaluated successfully',
            content: jsonContent('#/components/schemas/RemedialReassessResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // CHAT & MESSAGING
    // ----------------------------------------------------
    '/api/v1/chat/rooms': {
      get: {
        tags: ['Chat'],
        summary: 'List user chat rooms',
        description: 'Returns all direct chats, study groups, support channels, and mentor conversations.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'type', in: 'query', schema: { $ref: '#/components/schemas/ChatRoomType' } },
        ],
        responses: {
          200: {
            description: 'List of chat rooms',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['rooms'],
                  properties: {
                    rooms: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/ChatRoomSummary' },
                    },
                  },
                },
              },
            },
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/chat/rooms/{roomId}/messages': {
      get: {
        tags: ['Chat'],
        summary: 'Get message history for a chat room',
        description: 'Returns chronological messages for the room with pagination support.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
          { name: 'before', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Chat messages returned',
            content: jsonContent('#/components/schemas/ChatMessagesResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
      post: {
        tags: ['Chat'],
        summary: 'Send message to chat room',
        description: 'Posts a new text, voice note, image, or file attachment to the specified chat room.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'roomId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/SendChatMessageRequest'),
        },
        responses: {
          201: {
            description: 'Message sent successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['message'],
                  properties: {
                    message: { $ref: '#/components/schemas/ChatMessageItem' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/chat/messages/{messageId}/read': {
      post: {
        tags: ['Chat'],
        summary: 'Mark chat message as read',
        description: 'Updates read receipt status and acknowledges message delivery.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'messageId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Message marked as read',
            content: jsonContent('#/components/schemas/MarkMessageReadResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },

    // ----------------------------------------------------
    // GAMIFICATION & PET COMPANION
    // ----------------------------------------------------
    '/api/v1/gamification/profile': {
      get: {
        tags: ['Gamification'],
        summary: 'Get student gamification profile',
        description: 'Returns student level, XP, daily streak, league tier, coins, and achievements.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Gamification profile data',
            content: jsonContent('#/components/schemas/GamificationProfileResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/gamification/achievements': {
      get: {
        tags: ['Gamification'],
        summary: 'List active achievements with unlock status',
        description: 'Returns all active achievement definitions for the authenticated student with unlock status.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Achievements list',
            content: jsonContent('#/components/schemas/AchievementsListResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/gamification/achievements/check': {
      post: {
        tags: ['Gamification'],
        summary: 'Evaluate and unlock newly earned achievements',
        description: 'Evaluates achievement conditions and unlocks newly earned badges, awarding XP and gems.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Achievement evaluation result',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/gamification/leaderboard': {
      get: {
        tags: ['Gamification'],
        summary: 'Get student gamification leaderboard',
        description: 'Returns ranked students ordered by XP and streak for weekly or all-time periods.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          { name: 'period', in: 'query', schema: { type: 'string', enum: ['weekly', 'all_time'], default: 'weekly' } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
        ],
        responses: {
          200: {
            description: 'Leaderboard rankings',
            content: jsonContent('#/components/schemas/LeaderboardResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/gamification/pet': {
      get: {
        tags: ['Gamification'],
        summary: 'Get student virtual pet companion state',
        description: 'Retrieves current pet mood, evolution stage, level, XP progress, and equipped skins.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Pet companion state returned',
            content: jsonContent('#/components/schemas/PetCompanionState'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/gamification/pet/interact': {
      post: {
        tags: ['Gamification'],
        summary: 'Interact with virtual pet companion',
        description: 'Feeds, trains, rests, or customizes the pet, boosting mood and earning companion XP.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/PetInteractRequest'),
        },
        responses: {
          200: {
            description: 'Pet interaction outcome',
            content: jsonContent('#/components/schemas/PetInteractResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // OFFLINE SYNC
    // ----------------------------------------------------
    '/api/v1/sync/batch': {
      post: {
        tags: ['Sync'],
        summary: 'Batch sync offline mobile client data',
        description: 'Pushes queued offline exam submissions, roadmap node progress, and video watch telemetry in a single batch.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/SyncBatchRequest'),
        },
        responses: {
          200: {
            description: 'Batch synchronization completed',
            content: jsonContent('#/components/schemas/SyncBatchResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/sync/status': {
      get: {
        tags: ['Sync'],
        summary: 'Get server sync status and recommendations',
        description: 'Checks server synchronization readiness, timestamp clock drift, and upstream changes.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Sync status and recommendation',
            content: jsonContent('#/components/schemas/SyncStatusResponse'),
          },
          401: errorResponses[401],
        },
      },
    },

    // ----------------------------------------------------
    // HEALTH CHECKS
    // ----------------------------------------------------
    '/api/v1/health': {
      get: {
        tags: ['Health'],
        summary: 'Core API health status',
        description: 'Liveness status and current ISO server timestamp.',
        responses: {
          200: {
            description: 'Server is healthy',
            content: jsonContent('#/components/schemas/HealthResponse'),
          },
        },
      },
    },
    '/api/v1/health/ready': {
      get: {
        tags: ['Health'],
        summary: 'Readiness check verifying database and pgvector extension',
        description: 'Runs probe query against PostgreSQL and pgvector extension.',
        responses: {
          200: {
            description: 'All subsystems healthy and ready for traffic',
            content: jsonContent('#/components/schemas/HealthReadyResponse'),
          },
          503: {
            description: 'One or more subsystems unavailable',
            content: jsonContent('#/components/schemas/ErrorResponse'),
          },
        },
      },
    },
    '/api/v1/health/live': {
      get: {
        tags: ['Health'],
        summary: 'Kubernetes/Docker container liveness probe',
        description: 'Basic HTTP probe verifying process responsiveness.',
        responses: {
          200: {
            description: 'Container is live',
            content: jsonContent('#/components/schemas/HealthLiveResponse'),
          },
        },
      },
    },

    // ----------------------------------------------------
    // WEB HARDENING & LEARNING STAGE ENDPOINTS
    // ----------------------------------------------------
    '/api/orders': {
      post: {
        tags: ['Orders & Payments'],
        summary: 'Create checkout order honoring discounts and locking digital items to 1',
        description: 'Calculates order pricing honoring promotional discounts, clamps digital product quantity to 1, verifies no duplicate ownership, and validates coupon without incrementing usage.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateOrderRequest'),
        },
        responses: {
          201: {
            description: 'Order created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['orderId', 'totalPrice', 'currency'],
                  properties: {
                    orderId: { type: 'string' },
                    paymentUrl: { type: 'string' },
                    totalPrice: { type: 'number' },
                    currency: { type: 'string', example: 'IRT' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders & Payments'],
        summary: 'Get secure order details (IDOR protected)',
        description: 'Retrieves order details strictly for the order owner or administrator.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'Order ID' },
        ],
        responses: {
          200: {
            description: 'Order details returned',
            content: jsonContent('#/components/schemas/OrderDetail'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/media/key': {
      get: {
        tags: ['Media'],
        summary: 'Get AES-128 HLS decryption key',
        description: 'Delivers raw 16-byte binary decryption key strictly to authenticated users holding a verified enrollment for the course or for free preview lessons.',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'assetId', in: 'query', schema: { type: 'string' } },
          { name: 'lessonId', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: '16-byte binary AES-128 key',
            content: {
              'application/octet-stream': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/permissions': {
      get: {
        tags: ['Permissions'],
        summary: 'Get the full role permission matrix',
        description: 'Returns the persisted role capability matrix plus the platform defaults. Restricted to staff roles and internal services.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Role permission matrix',
            content: jsonContent('#/components/schemas/PermissionMatrixResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
      put: {
        tags: ['Permissions'],
        summary: 'Replace the role permission matrix',
        description: 'Persists the role capability matrix. Requires settings.access.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdatePermissionsRequest'),
        },
        responses: {
          200: {
            description: 'Matrix saved',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
        },
      },
    },
    '/api/v1/permissions/me': {
      get: {
        tags: ['Permissions'],
        summary: 'Get the effective permissions of the current user role',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Effective role permissions',
            content: jsonContent('#/components/schemas/EffectivePermissionsResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/learning/lessons/{lessonId}/checkpoints': {
      get: {
        tags: ['Learning'],
        summary: 'List interactive checkpoints for a lesson',
        description: 'Returns timestamped interactive checkpoints. Free preview lessons are open; protected lessons require a paid enrollment or the ADMIN role.',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'lessonId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Lesson checkpoints',
            content: jsonContent('#/components/schemas/InteractiveCheckpointListResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
      post: {
        tags: ['Learning'],
        summary: 'Create an interactive checkpoint for a lesson',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'lessonId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateInteractiveCheckpointRequest'),
        },
        responses: {
          201: {
            description: 'Checkpoint created',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'checkpoint'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    checkpoint: { $ref: '#/components/schemas/InteractiveCheckpoint' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/learning/checkpoints/{id}': {
      patch: {
        tags: ['Learning'],
        summary: 'Update an interactive checkpoint',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateInteractiveCheckpointRequest'),
        },
        responses: {
          200: {
            description: 'Checkpoint updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'checkpoint'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    checkpoint: { $ref: '#/components/schemas/InteractiveCheckpoint' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
      delete: {
        tags: ['Learning'],
        summary: 'Delete an interactive checkpoint',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Checkpoint deleted',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/learning/notes': {
      get: {
        tags: ['Learning'],
        summary: 'List the authenticated student timestamped notes',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'lessonId', in: 'query', schema: { type: 'string' } },
          { name: 'courseId', in: 'query', schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Student notes',
            content: jsonContent('#/components/schemas/LessonNoteListResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
    '/api/v1/learning/lessons/{lessonId}/notes': {
      post: {
        tags: ['Learning'],
        summary: 'Create or update a student timestamped note',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'lessonId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateLearningNoteRequest'),
        },
        responses: {
          201: {
            description: 'Note saved',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'note'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    note: { $ref: '#/components/schemas/LessonNote' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          403: errorResponses[403],
          404: errorResponses[404],
        },
      },
    },
    '/api/v1/learning/notes/{id}': {
      patch: {
        tags: ['Learning'],
        summary: 'Update a student timestamped note',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateLearningNoteRequest'),
        },
        responses: {
          200: {
            description: 'Note updated',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['success', 'note'],
                  properties: {
                    success: { type: 'boolean', example: true },
                    note: { $ref: '#/components/schemas/LessonNote' },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
      delete: {
        tags: ['Learning'],
        summary: 'Delete a student timestamped note',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Note deleted',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          401: errorResponses[401],
          404: errorResponses[404],
        },
      },
    },
    '/api/user/notes': {
      get: {
        tags: ['Users'],
        summary: 'Get student timestamped notes for a lesson',
        description: 'Retrieves persistent, student-authored timestamped study notes on a specific lesson.',
        security: [{ cookieAuth: [] }],
        parameters: [
          { name: 'lessonId', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'List of student notes',
            content: jsonContent('#/components/schemas/LessonNoteListResponse'),
          },
          401: errorResponses[401],
        },
      },
      post: {
        tags: ['Users'],
        summary: 'Create or update student timestamped note',
        description: 'Persists student timestamped note to the database.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/CreateLessonNoteRequest'),
        },
        responses: {
          201: {
            description: 'Note saved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['id', 'success'],
                  properties: {
                    id: { type: 'string' },
                    success: { type: 'boolean', example: true },
                  },
                },
              },
            },
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/user/profile': {
      put: {
        tags: ['Users'],
        summary: 'Update user profile with two-step OTP verification for phone number changes',
        description: 'Updates student name and requires OTP verification before committing mobile number changes.',
        security: [{ cookieAuth: [] }],
        requestBody: {
          required: true,
          content: jsonContent('#/components/schemas/UpdateProfileWithOtpRequest'),
        },
        responses: {
          200: {
            description: 'Profile updated successfully',
            content: jsonContent('#/components/schemas/SuccessResponse'),
          },
          400: errorResponses[400],
          401: errorResponses[401],
        },
      },
    },
    '/api/cron/reconcile-payments': {
      get: {
        tags: ['Orders & Payments'],
        summary: 'Reconcile unverified payments and expire abandoned pending orders',
        description: 'Scheduled cron task to verify pending transactions with ZarinPal and mark expired abandoned orders older than 2 hours.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Reconciliation outcome',
            content: jsonContent('#/components/schemas/PaymentReconciliationResponse'),
          },
          401: errorResponses[401],
        },
      },
    },
  },
};

// Write output files
const targetContractsPath = path.resolve(__dirname, '../openapi.json');
const docsPath = path.resolve(__dirname, '../../../docs/openapi.json');

fs.writeFileSync(targetContractsPath, JSON.stringify(openApiSpec, null, 2), 'utf-8');
console.log(`[OpenAPI] Wrote full spec to ${targetContractsPath}`);

if (fs.existsSync(path.dirname(docsPath))) {
  fs.writeFileSync(docsPath, JSON.stringify(openApiSpec, null, 2), 'utf-8');
  console.log(`[OpenAPI] Wrote documentation copy to ${docsPath}`);
}
