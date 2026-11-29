import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import { CORE_API_URL, DEFAULT_CORE_API_URL, getCoreApiUrl } from "./config";

export { CORE_API_URL, DEFAULT_CORE_API_URL, getCoreApiUrl };

export interface ApiFetchOptions extends RequestInit {
  token?: string;
  forwardAuth?: boolean;
}

/**
 * Base fetcher for Core API with SSR auth token & request context forwarding.
 */
export async function coreApiFetch<T = any>(
  endpoint: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { token, forwardAuth = true, headers: customHeaders, ...fetchOpts } = options;

  const requestHeaders = new Headers(customHeaders || {});
  if (!requestHeaders.has("Content-Type") && !(fetchOpts.body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
  }

  // Forward internal service key for server-to-server calls
  const serviceKey = process.env.INTERNAL_SERVICE_KEY;
  if (serviceKey && !requestHeaders.has("X-Internal-Service-Key")) {
    requestHeaders.set("X-Internal-Service-Key", serviceKey);
  }

  // Token forwarding for SSR Server Components / Actions
  if (token) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  } else if (forwardAuth) {
    try {
      // 1. Check direct cookies
      const cookieStore = await cookies();
      const cookieToken = cookieStore.get("token")?.value;

      if (cookieToken) {
        requestHeaders.set("Authorization", `Bearer ${cookieToken}`);
      }

      // 2. Extract and forward NextAuth session user metadata if available
      const session = await auth();
      if (session?.user) {
        if (!cookieToken && (session as any).token) {
          requestHeaders.set("Authorization", `Bearer ${(session as any).token}`);
        }
        if (session.user.id) {
          requestHeaders.set("x-user-id", session.user.id);
        }
        if (session.user.role) {
          requestHeaders.set("x-user-role", session.user.role);
        }
        if (session.user.name) {
          requestHeaders.set("x-user-name", encodeURIComponent(session.user.name));
        }
        if ((session.user as any).mobile) {
          requestHeaders.set("x-user-mobile", (session.user as any).mobile);
        }
      }

      // 3. Forward tracing & client IP context
      const incomingHeaders = await headers();
      const clientIp =
        incomingHeaders.get("x-forwarded-for") ||
        incomingHeaders.get("x-real-ip");
      const requestId = incomingHeaders.get("x-request-id");

      if (clientIp) requestHeaders.set("x-forwarded-for", clientIp);
      if (requestId) requestHeaders.set("x-request-id", requestId);
    } catch {
      // Running in client environment or context where headers() is unavailable
    }
  }

  const url = `${getCoreApiUrl()}${
    endpoint.startsWith("/") ? endpoint : `/${endpoint}`
  }`;

  const res = await fetch(url, {
    ...fetchOpts,
    headers: requestHeaders,
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const error = data?.error || data?.message || `API request failed with status ${res.status}`;
    const failure = new Error(error) as Error & { status?: number; data?: unknown };
    failure.status = res.status;
    failure.data = data;
    throw failure;
  }

  return data as T;
}

// Module-specific API wrappers
export const api = {
  auth: {
    sendOtp: (mobile: string, flow?: "login" | "register") =>
      coreApiFetch<{ success: boolean; message: string }>("/api/v1/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({ mobile, flow }),
      }),
    verifyOtp: (mobile: string, code: number, fingerprint?: string) =>
      coreApiFetch<{ success: boolean; token: string; user: any; isNewUser: boolean }>(
        "/api/v1/auth/verify-otp",
        {
          method: "POST",
          body: JSON.stringify({ mobile, code, fingerprint }),
        }
      ),
    logout: () =>
      coreApiFetch<{ success: boolean; message: string }>("/api/v1/auth/logout", {
        method: "POST",
      }),
    getSession: () => coreApiFetch<{ user: any }>("/api/v1/auth/session"),
  },

  users: {
    getMe: () => coreApiFetch<{ user: any }>("/api/v1/users/me"),
    updateMe: (data: { name?: string; avatar?: string }) =>
      coreApiFetch<{ user: any }>("/api/v1/users/me", {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    adminList: (params?: { page?: number; limit?: number; search?: string; role?: string }) => {
      const qs = new URLSearchParams((params as any) || {}).toString();
      return coreApiFetch<{ users: any[]; pagination: any }>(`/api/v1/users?${qs}`);
    },
    adminUpdateRole: (id: string, role: string) =>
      coreApiFetch<{ user: any }>(`/api/v1/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      }),
  },

  courses: {
    list: (params?: { page?: number; limit?: number; search?: string; categoryId?: string; gradeId?: string }) => {
      const qs = new URLSearchParams((params as any) || {}).toString();
      return coreApiFetch<{ courses: any[]; pagination: any }>(`/api/v1/courses?${qs}`);
    },
    get: (idOrSlug: string) => coreApiFetch<{ course: any }>(`/api/v1/courses/${idOrSlug}`),
    create: (data: any) =>
      coreApiFetch<{ course: any }>("/api/v1/courses", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      coreApiFetch<{ course: any }>(`/api/v1/courses/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    updateCurriculum: (id: string, chapters: any[]) =>
      coreApiFetch<{ course: any }>(`/api/v1/courses/${id}/curriculum`, {
        method: "POST",
        body: JSON.stringify({ chapters }),
      }),
    enroll: (id: string) =>
      coreApiFetch<{ success: boolean; orderId: string; status: string }>(`/api/v1/courses/${id}/enroll`, {
        method: "POST",
      }),
  },

  exams: {
    getLessonQuizzes: (lessonId: string) =>
      coreApiFetch<{ quizzes: any[] }>(`/api/v1/exams/lessons/${lessonId}/quizzes`),
    createQuiz: (lessonId: string, data: any) =>
      coreApiFetch<{ quiz: any }>(`/api/v1/exams/lessons/${lessonId}/quizzes`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    submitQuiz: (quizId: string, selectedOptionId: string) =>
      coreApiFetch<{ isCorrect: boolean; xpEarned: number; explanation?: string; submission: any }>(
        `/api/v1/exams/quizzes/${quizId}/submit`,
        {
          method: "POST",
          body: JSON.stringify({ selectedOptionId }),
        }
      ),
  },

  posts: {
    list: (params?: { page?: number; limit?: number; category?: string; tag?: string; search?: string }) => {
      const qs = new URLSearchParams((params as any) || {}).toString();
      return coreApiFetch<{ posts: any[]; pagination: any }>(`/api/v1/posts?${qs}`);
    },
    get: (slugOrId: string) => coreApiFetch<{ post: any }>(`/api/v1/posts/${slugOrId}`),
    adminList: (params?: { page?: number; limit?: number; status?: string }) => {
      const qs = new URLSearchParams((params as any) || {}).toString();
      return coreApiFetch<{ posts: any[]; pagination: any }>(`/api/v1/posts/admin/all?${qs}`);
    },
    create: (data: any) =>
      coreApiFetch<{ post: any }>("/api/v1/posts", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (id: string, data: any) =>
      coreApiFetch<{ post: any }>(`/api/v1/posts/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      coreApiFetch<{ success: boolean; message: string }>(`/api/v1/posts/${id}`, {
        method: "DELETE",
      }),
  },

  media: {
    getUploadUrl: (data: { filename: string; fileSize: number; title?: string; lessonId?: string }) =>
      coreApiFetch<{ assetId: string; rawS3Key: string; uploadUrl: string; bucket: string }>(
        "/api/v1/media/upload-url",
        {
          method: "POST",
          body: JSON.stringify(data),
        }
      ),
    updateTranscode: (assetId: string, data: any) =>
      coreApiFetch<{ asset: any }>(`/api/v1/media/assets/${assetId}/transcode`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    listAssets: (params?: { page?: number; limit?: number; status?: string }) => {
      const qs = new URLSearchParams((params as any) || {}).toString();
      return coreApiFetch<{ assets: any[]; pagination: any }>(`/api/v1/media/assets?${qs}`);
    },
  },

  analytics: {
    trackLessonProgress: (data: { lessonId: string; progress: number; currentTime: number; completed?: boolean }) =>
      coreApiFetch<{ success: boolean; progress: any }>("/api/v1/analytics/progress/lesson", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    getCourseProgress: (courseId: string) =>
      coreApiFetch<{
        courseId: string;
        totalLessons: number;
        completedLessons: number;
        overallPercent: number;
        chapters: any[];
      }>(`/api/v1/analytics/progress/course/${courseId}`),
    getDashboardMetrics: () => coreApiFetch<{ metrics: any; recentOrders: any[] }>("/api/v1/analytics/dashboard"),
  },

  settings: {
    getPublic: () => coreApiFetch<{ settings: Record<string, string> }>("/api/v1/settings/public"),
    getAllAdmin: () => coreApiFetch<{ settings: Record<string, string> }>("/api/v1/settings"),
    updateAdmin: (settings: Record<string, string>) =>
      coreApiFetch<{ success: boolean; message: string }>("/api/v1/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      }),
    getModelMatrix: () => coreApiFetch<{ matrix: any[] }>("/api/v1/settings/model-matrix"),
    updateModelMatrix: (taskName: string, data: any) =>
      coreApiFetch<{ matrixEntry: any }>(`/api/v1/settings/model-matrix/${taskName}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    verifyZarinpal: (data: { authority: string; amount: number; merchantId?: string }) =>
      coreApiFetch<{ success: boolean; refId?: number; code?: number; error?: string }>(
        "/api/v1/settings/payment/zarinpal/verify",
        {
          method: "POST",
          body: JSON.stringify(data),
        }
      ),
  },

  health: {
    check: () => coreApiFetch<{ status: string }>("/api/v1/health"),
    ready: () => coreApiFetch<{ status: string; database?: string; pgvector?: string }>("/api/v1/health/ready"),
    live: () => coreApiFetch<{ status: string }>("/api/v1/health/live"),
  },
};
