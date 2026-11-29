export const DEFAULT_CORE_API_URL = "http://localhost:3001";

export function getCoreApiUrl(): string {
  return (process.env.CORE_API_URL || DEFAULT_CORE_API_URL).replace(/\/+$/, "");
}

export const CORE_API_URL = getCoreApiUrl();
