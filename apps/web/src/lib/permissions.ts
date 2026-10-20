import { db } from "@/lib/db";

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
  | "settings.access";

export type RolePermissions = Record<PermissionKey, boolean>;
export type PermissionMap = Record<string, RolePermissions>;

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
  },
};

export function getDefaultPermissions(): PermissionMap {
  return JSON.parse(JSON.stringify(DEFAULT_PERMISSIONS));
}

let cachedPermissions: PermissionMap | null = null;
let cachedPermissionsTimestamp = 0;
const PERMISSIONS_CACHE_TTL_MS = 60 * 1000; // 60 seconds

export function invalidatePermissionsCache(): void {
  cachedPermissions = null;
  cachedPermissionsTimestamp = 0;
}

export async function getPermissions(): Promise<PermissionMap> {
  const now = Date.now();
  if (cachedPermissions && now - cachedPermissionsTimestamp < PERMISSIONS_CACHE_TTL_MS) {
    return JSON.parse(JSON.stringify(cachedPermissions));
  }

  const defaults = getDefaultPermissions();
  try {
    const row = await db.setting.findUnique({ where: { key: "permissions" } });
    if (!row) {
      cachedPermissions = defaults;
      cachedPermissionsTimestamp = now;
      return JSON.parse(JSON.stringify(defaults));
    }
    const stored: Partial<PermissionMap> = JSON.parse(row.value);
    for (const role of Object.keys(defaults)) {
      if (stored[role]) {
        defaults[role] = { ...defaults[role], ...stored[role] };
      }
    }
    // Also attach any custom roles that might be stored
    for (const [role, perms] of Object.entries(stored)) {
      if (!defaults[role]) {
        defaults[role] = { ...defaults.WRITER, ...perms } as RolePermissions;
      }
    }
    cachedPermissions = defaults;
    cachedPermissionsTimestamp = now;
    return JSON.parse(JSON.stringify(defaults));
  } catch {
    return defaults;
  }
}

export async function hasPermission(
  role: string,
  permission: PermissionKey
): Promise<boolean> {
  const upper = (role || "").toUpperCase();
  if (upper === "ADMIN") {
    if (permission === "blog.needsApproval" || permission === "media.requestApproval") {
      return false;
    }
    return true;
  }
  const perms = await getPermissions();
  return perms[upper]?.[permission] ?? false;
}

export async function savePermissions(perms: PermissionMap): Promise<void> {
  await db.setting.upsert({
    where: { key: "permissions" },
    update: { value: JSON.stringify(perms) },
    create: { key: "permissions", value: JSON.stringify(perms) },
  });
  invalidatePermissionsCache();
}
