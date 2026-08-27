// Shared types placeholder for Jahat Monorepo

export interface UserSummary {
  id: string;
  name?: string | null;
  email?: string | null;
  role: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}
