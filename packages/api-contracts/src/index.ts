import type { components, paths } from './schema.js';

export * from './schema.js';

export type Schemas = components['schemas'];
export type UserSummary = components['schemas']['UserSummary'];
export type UserProfile = components['schemas']['UserProfile'];
export type CourseSummary = components['schemas']['CourseSummary'];
export type CourseDetail = components['schemas']['CourseDetail'];
export type RoadmapDetail = components['schemas']['RoadmapDetail'];
export type RoadmapNode = components['schemas']['RoadmapNode'];
export type ExamSummary = components['schemas']['ExamSummary'];
export type ExamDetail = components['schemas']['ExamDetail'];
export type ExamSubmissionDetail = components['schemas']['ExamSubmissionDetail'];
export type PostSummary = components['schemas']['PostSummary'];
export type PostDetail = components['schemas']['PostDetail'];
export type GenerationRunSummary = components['schemas']['GenerationRunSummary'];
export type GenerationRunDetail = components['schemas']['GenerationRunDetail'];
export type MediaAssetDetail = components['schemas']['MediaAssetDetail'];
export type OrderDetail = components['schemas']['OrderDetail'];
export type CertificateSummary = components['schemas']['CertificateSummary'];
export type CommentDetail = components['schemas']['CommentDetail'];
export type RemedialDashboardResponse = components['schemas']['RemedialDashboardResponse'];
export type RemedialInterventionCard = components['schemas']['RemedialInterventionCard'];
export type RemedialReassessRequest = components['schemas']['RemedialReassessRequest'];
export type RemedialReassessResponse = components['schemas']['RemedialReassessResponse'];
export type ChatRoomSummary = components['schemas']['ChatRoomSummary'];
export type ChatMessageItem = components['schemas']['ChatMessageItem'];
export type SendChatMessageRequest = components['schemas']['SendChatMessageRequest'];
export type ChatMessagesResponse = components['schemas']['ChatMessagesResponse'];
export type MarkMessageReadResponse = components['schemas']['MarkMessageReadResponse'];
export type GamificationProfileResponse = components['schemas']['GamificationProfileResponse'];
export type SkillTreeNode = components['schemas']['SkillTreeNode'];
export type SkillTreeResponse = components['schemas']['SkillTreeResponse'];
export type UnlockSkillNodeRequest = components['schemas']['UnlockSkillNodeRequest'];
export type UnlockSkillNodeResponse = components['schemas']['UnlockSkillNodeResponse'];
export type PetCompanionState = components['schemas']['PetCompanionState'];
export type PetInteractRequest = components['schemas']['PetInteractRequest'];
export type PetInteractResponse = components['schemas']['PetInteractResponse'];
export type SyncBatchRequest = components['schemas']['SyncBatchRequest'];
export type SyncBatchResponse = components['schemas']['SyncBatchResponse'];
export type SyncStatusResponse = components['schemas']['SyncStatusResponse'];

export interface ApiClientConfig {
  baseUrl?: string;
  getToken?: () => string | null | Promise<string | null>;
  internalServiceKey?: string;
}

export class CoreApiClient {
  private baseUrl: string;
  private getToken?: () => string | null | Promise<string | null>;
  private internalServiceKey?: string;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = (config.baseUrl || process.env.CORE_API_URL || 'http://localhost:3001').replace(/\/$/, '');
    this.getToken = config.getToken;
    this.internalServiceKey = config.internalServiceKey || process.env.INTERNAL_SERVICE_KEY;
  }

  private async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    if (this.getToken) {
      const token = await this.getToken();
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    if (this.internalServiceKey && !headers.has('X-Internal-Service-Key')) {
      headers.set('X-Internal-Service-Key', this.internalServiceKey);
    }

    const url = `${this.baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const errorMsg = data?.error || data?.message || `Request failed with status ${res.status}`;
      throw new Error(errorMsg);
    }

    return data as T;
  }

  // Auth endpoints
  readonly auth = {
    sendOtp: (mobile: string, flow?: 'login' | 'register') =>
      this.request<components['schemas']['SendOtpResponse']>('/api/v1/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile, flow }),
      }),
    verifyOtp: (mobile: string, code: number, fingerprint?: string) =>
      this.request<components['schemas']['VerifyOtpResponse']>('/api/v1/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile, code, fingerprint }),
      }),
    logout: () =>
      this.request<components['schemas']['SuccessResponse']>('/api/v1/auth/logout', {
        method: 'POST',
      }),
    getSession: () =>
      this.request<components['schemas']['SessionResponse']>('/api/v1/auth/session', {
        method: 'GET',
      }),
  };

  // Users
  readonly users = {
    getMe: () => this.request<{ user: components['schemas']['UserProfile'] }>('/api/v1/users/me'),
    updateMe: (data: components['schemas']['UpdateProfileRequest']) =>
      this.request<{ user: components['schemas']['UserSummary'] }>('/api/v1/users/me', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    adminList: (params?: { page?: number; limit?: number; search?: string; role?: components['schemas']['UserRole'] }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['UserListResponse']>(`/api/v1/users?${query}`);
    },
    adminUpdateRole: (id: string, role: components['schemas']['UserRole']) =>
      this.request<{ user: components['schemas']['UserSummary'] }>(`/api/v1/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    listDevices: () =>
      this.request<{ devices: components['schemas']['DeviceSession'][] }>('/api/v1/devices'),
  };

  // Courses
  readonly courses = {
    list: (params?: { page?: number; limit?: number; search?: string; categoryId?: string; gradeId?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['CourseListResponse']>(`/api/v1/courses?${query}`);
    },
    get: (idOrSlug: string) =>
      this.request<components['schemas']['CourseDetailResponse']>(`/api/v1/courses/${idOrSlug}`),
    create: (data: components['schemas']['CreateCourseRequest']) =>
      this.request<{ course: components['schemas']['CourseDetail'] }>('/api/v1/courses', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: components['schemas']['UpdateCourseRequest']) =>
      this.request<{ course: components['schemas']['CourseDetail'] }>(`/api/v1/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/courses/${id}`, {
        method: 'DELETE',
      }),
    updateCurriculum: (id: string, chapters: components['schemas']['CurriculumChapterInput'][]) =>
      this.request<{ course: components['schemas']['CourseDetail'] }>(`/api/v1/courses/${id}/curriculum`, {
        method: 'POST',
        body: JSON.stringify({ chapters }),
      }),
    enroll: (id: string) =>
      this.request<components['schemas']['EnrollResponse']>(`/api/v1/courses/${id}/enroll`, {
        method: 'POST',
      }),
  };

  // Visual Roadmap
  readonly roadmap = {
    get: (courseId: string) =>
      this.request<components['schemas']['RoadmapResponse']>(`/api/v1/courses/${courseId}/roadmap`),
    batchUpsert: (courseId: string, data: components['schemas']['RoadmapBatchUpsertRequest']) =>
      this.request<components['schemas']['RoadmapResponse']>(`/api/v1/courses/${courseId}/roadmap`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    autoGenerate: (courseId: string, data?: components['schemas']['RoadmapAutoGenerateRequest']) =>
      this.request<components['schemas']['RoadmapResponse']>(`/api/v1/courses/${courseId}/roadmap/auto-generate`, {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }),
    publish: (courseId: string, isPublished: boolean) =>
      this.request<{ success: boolean; isPublished: boolean }>(`/api/v1/courses/${courseId}/roadmap/publish`, {
        method: 'POST',
        body: JSON.stringify({ isPublished }),
      }),
    updateNode: (courseId: string, nodeId: string, data: components['schemas']['RoadmapNodeInput']) =>
      this.request<{ node: components['schemas']['RoadmapNode'] }>(`/api/v1/courses/${courseId}/roadmap/nodes/${nodeId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    deleteNode: (courseId: string, nodeId: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/courses/${courseId}/roadmap/nodes/${nodeId}`, {
        method: 'DELETE',
      }),
    getProgress: (courseId: string) =>
      this.request<{ userRoadmap: components['schemas']['UserRoadmapProgress'] }>(`/api/v1/courses/${courseId}/roadmap/progress`),
  };

  // Exams & Quizzes
  readonly exams = {
    list: (params?: { courseId?: string; type?: components['schemas']['ExamType']; difficulty?: components['schemas']['ExamDifficulty']; page?: number; limit?: number; search?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['ExamListResponse']>(`/api/v1/exams?${query}`);
    },
    get: (id: string) =>
      this.request<{ exam: components['schemas']['ExamDetail'] }>(`/api/v1/exams/${id}`),
    create: (data: components['schemas']['CreateExamRequest']) =>
      this.request<{ exam: components['schemas']['ExamDetail'] }>('/api/v1/exams', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: components['schemas']['UpdateExamRequest']) =>
      this.request<{ exam: components['schemas']['ExamDetail'] }>(`/api/v1/exams/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/exams/${id}`, {
        method: 'DELETE',
      }),
    start: (id: string) =>
      this.request<{ submissionId: string; assignedBoss?: components['schemas']['PredefinedBossType']; assignedDiff?: components['schemas']['ExamDifficulty']; startedAt: string }>(`/api/v1/exams/${id}/start`, {
        method: 'POST',
      }),
    submit: (id: string, data: components['schemas']['SubmitExamRequest']) =>
      this.request<{ submission: components['schemas']['ExamSubmissionDetail']; totalScore: number; isPassed: boolean; bossDefeated?: boolean; xpEarned?: number }>(`/api/v1/exams/${id}/submit`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    listSubmissions: (params?: { examId?: string; userId?: string; status?: components['schemas']['SubmissionStatus']; page?: number; limit?: number }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<{ submissions: components['schemas']['ExamSubmissionDetail'][]; totalCount: number }>(`/api/v1/exams/submissions?${query}`);
    },
    getSubmission: (id: string) =>
      this.request<{ submission: components['schemas']['ExamSubmissionDetail'] }>(`/api/v1/exams/submissions/${id}`),
    gradeSubmission: (id: string, data: components['schemas']['GradeExamSubmissionRequest']) =>
      this.request<{ submission: components['schemas']['ExamSubmissionDetail'] }>(`/api/v1/exams/submissions/${id}/grade`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getLessonQuizzes: (lessonId: string) =>
      this.request<{ quizzes: components['schemas']['InVideoQuiz'][] }>(`/api/v1/exams/lessons/${lessonId}/quizzes`),
    createInVideoQuiz: (lessonId: string, data: components['schemas']['CreateInVideoQuizRequest']) =>
      this.request<{ quiz: components['schemas']['InVideoQuiz'] }>(`/api/v1/exams/lessons/${lessonId}/quizzes`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    submitInVideoQuiz: (quizId: string, selectedOptionId: string) =>
      this.request<components['schemas']['InVideoQuizSubmissionResponse']>(
        `/api/v1/exams/quizzes/${quizId}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({ selectedOptionId }),
        }
      ),
  };

  // Posts
  readonly posts = {
    list: (params?: { page?: number; limit?: number; category?: string; tag?: string; search?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['PostListResponse']>(`/api/v1/posts?${query}`);
    },
    get: (slugOrId: string) =>
      this.request<components['schemas']['PostDetailResponse']>(`/api/v1/posts/${slugOrId}`),
    adminList: (params?: { page?: number; limit?: number; status?: components['schemas']['PostStatus'] }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['PostListResponse']>(`/api/v1/posts/admin/all?${query}`);
    },
    create: (data: components['schemas']['CreatePostRequest']) =>
      this.request<components['schemas']['PostDetailResponse']>('/api/v1/posts', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    createDraftInternal: (data: components['schemas']['CreateInternalDraftPostRequest']) =>
      this.request<components['schemas']['PostDetailResponse']>('/api/v1/posts/internal/draft', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: components['schemas']['UpdatePostRequest']) =>
      this.request<components['schemas']['PostDetailResponse']>(`/api/v1/posts/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/posts/${id}`, {
        method: 'DELETE',
      }),
    getCategories: () =>
      this.request<{ categories: components['schemas']['Category'][] }>('/api/v1/posts/categories'),
    getTags: () =>
      this.request<{ tags: components['schemas']['Tag'][] }>('/api/v1/posts/tags'),
  };

  // AI Multi-Agent Studio
  readonly aiStudio = {
    listRuns: (params?: { page?: number; limit?: number; status?: components['schemas']['GenerationRunStatus']; type?: string; search?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['GenerationRunListResponse']>(`/api/v1/admin/ai/runs?${query}`);
    },
    createRun: (data: components['schemas']['CreateGenerationRunRequest']) =>
      this.request<{ run: components['schemas']['GenerationRunDetail'] }>('/api/v1/admin/ai/runs', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getRun: (runId: string) =>
      this.request<{ run: components['schemas']['GenerationRunDetail'] }>(`/api/v1/admin/ai/runs/${runId}`),
    cancelRun: (runId: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/admin/ai/runs/${runId}/cancel`, {
        method: 'POST',
      }),
    retryRun: (runId: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/admin/ai/runs/${runId}/retry`, {
        method: 'POST',
      }),
    getEvents: (runId: string) =>
      this.request<{ events: components['schemas']['GenerationEvent'][] }>(`/api/v1/admin/ai/runs/${runId}/events`),
    acceptStep: (runId: string, stepKey: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/admin/ai/runs/${runId}/steps/${stepKey}/accept`, {
        method: 'POST',
      }),
  };

  // Synchronous AI Microservice
  readonly aiService = {
    generateQuiz: (data: components['schemas']['QuizGenerateRequest']) =>
      this.request<components['schemas']['QuizGenerateResponse']>('/ai/v1/quiz/generate', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    analyzeExam: (data: components['schemas']['ExamAnalyzeRequest']) =>
      this.request<components['schemas']['ExamAnalyzeResponse']>('/ai/v1/exam/analyze', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    health: () =>
      this.request<components['schemas']['HealthResponse']>('/ai/v1/health'),
  };

  // Media
  readonly media = {
    getUploadUrl: (data: components['schemas']['MediaUploadUrlRequest']) =>
      this.request<components['schemas']['MediaUploadUrlResponse']>(
        '/api/v1/media/upload-url',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    updateTranscode: (assetId: string, data: components['schemas']['UpdateTranscodeRequest']) =>
      this.request<{ asset: components['schemas']['MediaAssetDetail'] }>(`/api/v1/media/assets/${assetId}/transcode`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    listAssets: (params?: { page?: number; limit?: number; status?: components['schemas']['VideoStatus'] }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['MediaAssetListResponse']>(`/api/v1/media/assets?${query}`);
    },
    getAsset: (assetId: string) =>
      this.request<{ asset: components['schemas']['MediaAssetDetail'] }>(`/api/v1/media/assets/${assetId}`),
    deleteAsset: (assetId: string) =>
      this.request<components['schemas']['SuccessResponse']>(`/api/v1/media/assets/${assetId}`, {
        method: 'DELETE',
      }),
  };

  // Orders & Checkout
  readonly orders = {
    list: () =>
      this.request<{ orders: components['schemas']['OrderDetail'][] }>('/api/v1/orders'),
    create: (data: components['schemas']['CreateOrderRequest']) =>
      this.request<{ order: components['schemas']['OrderDetail']; paymentUrl?: string }>('/api/v1/orders', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    get: (id: string) =>
      this.request<{ order: components['schemas']['OrderDetail'] }>(`/api/v1/orders/${id}`),
    validateCoupon: (data: components['schemas']['ValidateCouponRequest']) =>
      this.request<components['schemas']['ValidateCouponResponse']>('/api/v1/coupons/validate', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    verifyZarinpal: (data: components['schemas']['ZarinpalVerifyRequest']) =>
      this.request<components['schemas']['ZarinpalVerifyResponse']>(
        '/api/v1/settings/payment/zarinpal/verify',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
  };

  // Certificates
  readonly certificates = {
    getMyCertificates: () =>
      this.request<{ certificates: components['schemas']['CertificateSummary'][] }>('/api/v1/certificates/me'),
    verify: (certificateNo: string) =>
      this.request<{ valid: boolean; certificate: components['schemas']['CertificateSummary'] }>(`/api/v1/certificates/verify/${certificateNo}`),
  };

  // Analytics
  readonly analytics = {
    trackLessonProgress: (data: components['schemas']['TrackLessonProgressRequest']) =>
      this.request<components['schemas']['LessonProgressResponse']>('/api/v1/analytics/progress/lesson', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getCourseProgress: (courseId: string) =>
      this.request<components['schemas']['CourseProgressResponse']>(`/api/v1/analytics/progress/course/${courseId}`),
    getDashboardMetrics: () =>
      this.request<components['schemas']['DashboardMetricsResponse']>('/api/v1/analytics/dashboard'),
  };

  // Settings & Matrix
  readonly settings = {
    getPublic: () =>
      this.request<components['schemas']['SettingsResponse']>('/api/v1/settings/public'),
    getAllAdmin: () =>
      this.request<components['schemas']['SettingsResponse']>('/api/v1/settings'),
    updateAdmin: (settings: Record<string, string>) =>
      this.request<components['schemas']['SuccessResponse']>('/api/v1/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      }),
    getModelMatrix: () =>
      this.request<components['schemas']['ModelMatrixResponse']>('/api/v1/settings/model-matrix'),
    updateModelMatrix: (taskName: string, data: components['schemas']['UpdateModelRoutingRequest']) =>
      this.request<{ matrixEntry: components['schemas']['ModelRoutingConfig'] }>(`/api/v1/settings/model-matrix/${taskName}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    listMcpServers: () =>
      this.request<{ servers: components['schemas']['McpServer'][] }>('/api/v1/admin/mcp'),
  };

  // Remedial & Diagnostics
  readonly remedial = {
    getDashboard: () =>
      this.request<components['schemas']['RemedialDashboardResponse']>('/api/v1/remedial/dashboard'),
    submitReassess: (data: components['schemas']['RemedialReassessRequest']) =>
      this.request<components['schemas']['RemedialReassessResponse']>('/api/v1/remedial/reassess', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  };

  // Chat & Messaging
  readonly chat = {
    listRooms: (params?: { type?: components['schemas']['ChatRoomType'] }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<{ rooms: components['schemas']['ChatRoomSummary'][] }>(`/api/v1/chat/rooms?${query}`);
    },
    getMessages: (roomId: string, params?: { limit?: number; before?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<components['schemas']['ChatMessagesResponse']>(`/api/v1/chat/rooms/${roomId}/messages?${query}`);
    },
    sendMessage: (roomId: string, data: components['schemas']['SendChatMessageRequest']) =>
      this.request<{ message: components['schemas']['ChatMessageItem'] }>(`/api/v1/chat/rooms/${roomId}/messages`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    markRead: (messageId: string) =>
      this.request<components['schemas']['MarkMessageReadResponse']>(`/api/v1/chat/messages/${messageId}/read`, {
        method: 'POST',
      }),
  };

  // Gamification & Pet Companion
  readonly gamification = {
    getProfile: () =>
      this.request<components['schemas']['GamificationProfileResponse']>('/api/v1/gamification/profile'),
    getSkillTree: (courseId: string) =>
      this.request<components['schemas']['SkillTreeResponse']>(`/api/v1/gamification/skill-tree/${courseId}`),
    unlockSkillNode: (data: components['schemas']['UnlockSkillNodeRequest']) =>
      this.request<components['schemas']['UnlockSkillNodeResponse']>('/api/v1/gamification/skill-tree/unlock', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getPet: () =>
      this.request<components['schemas']['PetCompanionState']>('/api/v1/gamification/pet'),
    interactPet: (data: components['schemas']['PetInteractRequest']) =>
      this.request<components['schemas']['PetInteractResponse']>('/api/v1/gamification/pet/interact', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  };

  // Offline Sync
  readonly sync = {
    batch: (data: components['schemas']['SyncBatchRequest']) =>
      this.request<components['schemas']['SyncBatchResponse']>('/api/v1/sync/batch', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    status: () =>
      this.request<components['schemas']['SyncStatusResponse']>('/api/v1/sync/status'),
  };

  // Health
  readonly health = {
    check: () =>
      this.request<components['schemas']['HealthResponse']>('/api/v1/health'),
    ready: () =>
      this.request<components['schemas']['HealthReadyResponse']>('/api/v1/health/ready'),
    live: () =>
      this.request<components['schemas']['HealthLiveResponse']>('/api/v1/health/live'),
  };

  // Enterprise Backups, DR & Chaos Studio
  readonly backups = {
    getTelemetry: () =>
      this.request<any>('/api/v1/admin/backups/telemetry'),
    getTables: () =>
      this.request<any>('/api/v1/admin/backups/tables'),
    runCustomCheck: (data: any) =>
      this.request<any>('/api/v1/admin/backups/custom-check', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    runDrDrill: (data?: any) =>
      this.request<any>('/api/v1/admin/backups/dr-drill', {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }),
    getStreamUrl: (jobId: string) =>
      `${this.baseUrl}/api/v1/admin/backups/stream/${jobId}`,
  };
}
