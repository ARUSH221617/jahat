export * from './schema.js';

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
      this.request<{ success: boolean; message: string }>('/api/v1/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ mobile, flow }),
      }),
    verifyOtp: (mobile: string, code: number, fingerprint?: string) =>
      this.request<{ success: boolean; token: string; user: any; isNewUser: boolean }>(
        '/api/v1/auth/verify-otp',
        {
          method: 'POST',
          body: JSON.stringify({ mobile, code, fingerprint }),
        }
      ),
    logout: () =>
      this.request<{ success: boolean; message: string }>('/api/v1/auth/logout', {
        method: 'POST',
      }),
    getSession: () =>
      this.request<{ user: any }>('/api/v1/auth/session', {
        method: 'GET',
      }),
  };

  // Users
  readonly users = {
    getMe: () => this.request<{ user: any }>('/api/v1/users/me'),
    updateMe: (data: { name?: string; avatar?: string }) =>
      this.request<{ user: any }>('/api/v1/users/me', {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    adminList: (params?: { page?: number; limit?: number; search?: string; role?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<{ users: any[]; pagination: any }>(`/api/v1/users?${query}`);
    },
    adminUpdateRole: (id: string, role: string) =>
      this.request<{ user: any }>(`/api/v1/users/${id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
  };

  // Courses
  readonly courses = {
    list: (params?: { page?: number; limit?: number; search?: string; categoryId?: string; gradeId?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<{ courses: any[]; pagination: any }>(`/api/v1/courses?${query}`);
    },
    get: (idOrSlug: string) => this.request<{ course: any }>(`/api/v1/courses/${idOrSlug}`),
    create: (data: any) =>
      this.request<{ course: any }>('/api/v1/courses', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      this.request<{ course: any }>(`/api/v1/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    updateCurriculum: (id: string, chapters: any[]) =>
      this.request<{ course: any }>(`/api/v1/courses/${id}/curriculum`, {
        method: 'POST',
        body: JSON.stringify({ chapters }),
      }),
    enroll: (id: string) =>
      this.request<{ success: boolean; orderId: string; status: string }>(`/api/v1/courses/${id}/enroll`, {
        method: 'POST',
      }),
  };

  // Exams & Quizzes
  readonly exams = {
    getLessonQuizzes: (lessonId: string) =>
      this.request<{ quizzes: any[] }>(`/api/v1/exams/lessons/${lessonId}/quizzes`),
    createQuiz: (lessonId: string, data: any) =>
      this.request<{ quiz: any }>(`/api/v1/exams/lessons/${lessonId}/quizzes`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    submitQuiz: (quizId: string, selectedOptionId: string) =>
      this.request<{ isCorrect: boolean; xpEarned: number; explanation?: string; submission: any }>(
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
      return this.request<{ posts: any[]; pagination: any }>(`/api/v1/posts?${query}`);
    },
    get: (slugOrId: string) => this.request<{ post: any }>(`/api/v1/posts/${slugOrId}`),
    adminList: (params?: { page?: number; limit?: number; status?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<{ posts: any[]; pagination: any }>(`/api/v1/posts/admin/all?${query}`);
    },
    create: (data: any) =>
      this.request<{ post: any }>('/api/v1/posts', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    createDraftInternal: (data: any) =>
      this.request<{ post: any }>('/api/v1/posts/internal/draft', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      this.request<{ post: any }>(`/api/v1/posts/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      this.request<{ success: boolean; message: string }>(`/api/v1/posts/${id}`, {
        method: 'DELETE',
      }),
  };

  // Media
  readonly media = {
    getUploadUrl: (data: { filename: string; fileSize: number; title?: string; lessonId?: string }) =>
      this.request<{ assetId: string; rawS3Key: string; uploadUrl: string; bucket: string }>(
        '/api/v1/media/upload-url',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
    updateTranscode: (assetId: string, data: any) =>
      this.request<{ asset: any }>(`/api/v1/media/assets/${assetId}/transcode`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    listAssets: (params?: { page?: number; limit?: number; status?: string }) => {
      const query = new URLSearchParams((params as any) || {}).toString();
      return this.request<{ assets: any[]; pagination: any }>(`/api/v1/media/assets?${query}`);
    },
  };

  // Analytics
  readonly analytics = {
    trackLessonProgress: (data: { lessonId: string; progress: number; currentTime: number; completed?: boolean }) =>
      this.request<{ success: boolean; progress: any }>('/api/v1/analytics/progress/lesson', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getCourseProgress: (courseId: string) =>
      this.request<{
        courseId: string;
        totalLessons: number;
        completedLessons: number;
        overallPercent: number;
        chapters: any[];
      }>(`/api/v1/analytics/progress/course/${courseId}`),
    getDashboardMetrics: () => this.request<{ metrics: any; recentOrders: any[] }>('/api/v1/analytics/dashboard'),
  };

  // Settings
  readonly settings = {
    getPublic: () => this.request<{ settings: Record<string, string> }>('/api/v1/settings/public'),
    getAllAdmin: () => this.request<{ settings: Record<string, string> }>('/api/v1/settings'),
    updateAdmin: (settings: Record<string, string>) =>
      this.request<{ success: boolean; message: string }>('/api/v1/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      }),
    getModelMatrix: () => this.request<{ matrix: any[] }>('/api/v1/settings/model-matrix'),
    updateModelMatrix: (taskName: string, data: any) =>
      this.request<{ matrixEntry: any }>(`/api/v1/settings/model-matrix/${taskName}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    verifyZarinpal: (data: { authority: string; amount: number; merchantId?: string }) =>
      this.request<{ success: boolean; refId?: number; code?: number; error?: string }>(
        '/api/v1/settings/payment/zarinpal/verify',
        {
          method: 'POST',
          body: JSON.stringify(data),
        }
      ),
  };

  // Health
  readonly health = {
    check: () => this.request<{ status: string }>('/api/v1/health'),
    ready: () => this.request<{ status: string; database?: string; pgvector?: string }>('/api/v1/health/ready'),
    live: () => this.request<{ status: string }>('/api/v1/health/live'),
  };
}
