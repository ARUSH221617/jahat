export type PermissionKey =
  | "blog.create"
  | "blog.edit"
  | "blog.delete"
  | "blog.needsApproval"
  | "blog.approveActions"
  | "media.access"
  | "media.viewAll"
  | "media.deleteDirect"
  | "media.editDirect"
  | "media.requestApproval"
  | "media.approveActions"
  | "courses.access"
  | "books.access"
  | "podcasts.access"
  | "contentCategories.access"
  | "exams.access"
  | "achievements.access"
  | "products.access"
  | "coupons.access"
  | "transactions.access"
  | "orders.read"
  | "users.access"
  | "notifications.access"
  | "contacts.access"
  | "testimonials.access"
  | "ai.access"
  | "planner.access"
  | "planner.flow.create"
  | "planner.flow.delete"
  | "planner.flow.execute"
  | "planner.flow.export"
  | "presets.access"
  | "memory.access"
  | "mcp.access"
  | "settings.access"
  | "backups.view"
  | "backups.create"
  | "backups.drill"
  | "backups.restore";

export type RolePermissions = Record<PermissionKey, boolean>;
export type PermissionMap = Record<string, RolePermissions>;

/**
 * Local fallback used when the Core API is unreachable. The authoritative
 * matrix and its persistence live in the Core API.
 */
const DEFAULT_PERMISSIONS: PermissionMap = {
  ADMIN: {
    "blog.create": true,
    "blog.edit": true,
    "blog.delete": true,
    "blog.needsApproval": false,
    "blog.approveActions": true,
    "media.access": true,
    "media.viewAll": true,
    "media.deleteDirect": true,
    "media.editDirect": true,
    "media.requestApproval": false,
    "media.approveActions": true,
    "courses.access": true,
    "books.access": true,
    "podcasts.access": true,
    "contentCategories.access": true,
    "exams.access": true,
    "achievements.access": true,
    "products.access": true,
    "coupons.access": true,
    "transactions.access": true,
    "orders.read": true,
    "users.access": true,
    "notifications.access": true,
    "contacts.access": true,
    "testimonials.access": true,
    "ai.access": true,
    "planner.access": true,
    "planner.flow.create": true,
    "planner.flow.delete": true,
    "planner.flow.execute": true,
    "planner.flow.export": true,
    "presets.access": true,
    "memory.access": true,
    "mcp.access": true,
    "settings.access": true,
    "backups.view": true,
    "backups.create": true,
    "backups.drill": true,
    "backups.restore": true,
  },
  SUPER_WRITER: {
    "blog.create": true,
    "blog.edit": true,
    "blog.delete": false,
    "blog.needsApproval": false,
    "blog.approveActions": true,
    "media.access": true,
    "media.viewAll": false,
    "media.deleteDirect": false,
    "media.editDirect": false,
    "media.requestApproval": true,
    "media.approveActions": true,
    "courses.access": true,
    "books.access": true,
    "podcasts.access": true,
    "contentCategories.access": true,
    "exams.access": true,
    "achievements.access": true,
    "products.access": true,
    "coupons.access": false,
    "transactions.access": false,
    "orders.read": false,
    "users.access": false,
    "notifications.access": true,
    "contacts.access": true,
    "testimonials.access": true,
    "ai.access": true,
    "planner.access": true,
    "planner.flow.create": true,
    "planner.flow.delete": false,
    "planner.flow.execute": true,
    "planner.flow.export": true,
    "presets.access": true,
    "memory.access": false,
    "mcp.access": false,
    "settings.access": false,
    "backups.view": false,
    "backups.create": false,
    "backups.drill": false,
    "backups.restore": false,
  },
  WRITER: {
    "blog.create": true,
    "blog.edit": true,
    "blog.delete": false,
    "blog.needsApproval": true,
    "blog.approveActions": false,
    "media.access": true,
    "media.viewAll": false,
    "media.deleteDirect": false,
    "media.editDirect": false,
    "media.requestApproval": true,
    "media.approveActions": false,
    "courses.access": true,
    "books.access": true,
    "podcasts.access": true,
    "contentCategories.access": false,
    "exams.access": false,
    "achievements.access": false,
    "products.access": false,
    "coupons.access": false,
    "transactions.access": false,
    "orders.read": false,
    "users.access": false,
    "notifications.access": false,
    "contacts.access": false,
    "testimonials.access": true,
    "ai.access": true,
    "planner.access": false,
    "planner.flow.create": false,
    "planner.flow.delete": false,
    "planner.flow.execute": false,
    "planner.flow.export": false,
    "presets.access": false,
    "memory.access": false,
    "mcp.access": false,
    "settings.access": false,
    "backups.view": false,
    "backups.create": false,
    "backups.drill": false,
    "backups.restore": false,
  },
  AGENT: {
    "blog.create": true,
    "blog.edit": true,
    "blog.delete": false,
    "blog.needsApproval": true,
    "blog.approveActions": false,
    "media.access": true,
    "media.viewAll": true,
    "media.deleteDirect": false,
    "media.editDirect": false,
    "media.requestApproval": true,
    "media.approveActions": false,
    "courses.access": true,
    "books.access": true,
    "podcasts.access": true,
    "contentCategories.access": true,
    "exams.access": false,
    "achievements.access": false,
    "products.access": false,
    "coupons.access": false,
    "transactions.access": false,
    "orders.read": false,
    "users.access": false,
    "notifications.access": false,
    "contacts.access": false,
    "testimonials.access": false,
    "ai.access": true,
    "planner.access": true,
    "planner.flow.create": true,
    "planner.flow.delete": true,
    "planner.flow.execute": true,
    "planner.flow.export": true,
    "presets.access": true,
    "memory.access": true,
    "mcp.access": false,
    "settings.access": false,
    "backups.view": true,
    "backups.create": true,
    "backups.drill": true,
    "backups.restore": false,
  },
};

const CORE_API_URL = process.env.CORE_API_URL || "http://localhost:3001";
const PERMISSIONS_CACHE_TTL_MS = 60 * 1000;
const PERMISSIONS_FALLBACK_TTL_MS = 10 * 1000;

export function getDefaultPermissions(): PermissionMap {
  return JSON.parse(JSON.stringify(DEFAULT_PERMISSIONS));
}

let cachedPermissions: PermissionMap | null = null;
let cachedPermissionsTimestamp = 0;

export function invalidatePermissionsCache(): void {
  cachedPermissions = null;
  cachedPermissionsTimestamp = 0;
}

async function resolveAuthToken(explicit?: string): Promise<string | undefined> {
  if (explicit) return explicit;
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    return store.get("token")?.value;
  } catch {
    return undefined;
  }
}

async function permissionsFetch(
  path: string,
  init: RequestInit = {},
  token?: string
): Promise<any> {
  const headers = new Headers(init.headers || {});
  headers.set("Content-Type", "application/json");

  const authToken = await resolveAuthToken(token);
  if (authToken) {
    headers.set("Authorization", `Bearer ${authToken}`);
  }

  const serviceKey = process.env.INTERNAL_SERVICE_KEY;
  if (serviceKey) {
    headers.set("X-Internal-Service-Key", serviceKey);
  }

  const base = CORE_API_URL.replace(/\/$/, "");
  const timeoutSignal =
    typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
      ? AbortSignal.timeout(3000)
      : undefined;

  const res = await fetch(`${base}${path}`, {
    ...init,
    headers,
    cache: "no-store",
    signal: init.signal ?? timeoutSignal,
  });

  if (!res.ok) {
    const failure = new Error(
      `Core API permissions request failed with status ${res.status}`
    ) as Error & { status?: number };
    failure.status = res.status;
    throw failure;
  }

  return res.json().catch(() => null);
}

export async function getPermissions(token?: string): Promise<PermissionMap> {
  const now = Date.now();
  if (
    cachedPermissions &&
    now - cachedPermissionsTimestamp < PERMISSIONS_CACHE_TTL_MS
  ) {
    return JSON.parse(JSON.stringify(cachedPermissions));
  }

  try {
    const data = await permissionsFetch("/api/v1/permissions", {}, token);
    const permissions = data?.permissions;
    if (!permissions || typeof permissions !== "object") {
      const defaults = getDefaultPermissions();
      cachedPermissions = defaults;
      cachedPermissionsTimestamp =
        now - PERMISSIONS_CACHE_TTL_MS + PERMISSIONS_FALLBACK_TTL_MS;
      return defaults;
    }
    cachedPermissions = permissions as PermissionMap;
    cachedPermissionsTimestamp = now;
    return JSON.parse(JSON.stringify(cachedPermissions));
  } catch {
    const defaults = getDefaultPermissions();
    cachedPermissions = defaults;
    cachedPermissionsTimestamp =
      now - PERMISSIONS_CACHE_TTL_MS + PERMISSIONS_FALLBACK_TTL_MS;
    return defaults;
  }
}

export async function savePermissions(
  permissions: PermissionMap,
  token?: string
): Promise<void> {
  await permissionsFetch(
    "/api/v1/permissions",
    {
      method: "PUT",
      body: JSON.stringify({ permissions }),
    },
    token
  );
  invalidatePermissionsCache();
}

export async function hasPermission(
  role: string,
  permission: PermissionKey
): Promise<boolean> {
  const upper = (role || "").toUpperCase();
  if (upper === "ADMIN") {
    if (
      permission === "blog.needsApproval" ||
      permission === "media.requestApproval"
    ) {
      return false;
    }
    return true;
  }
  const perms = await getPermissions();
  return perms[upper]?.[permission] ?? false;
}
