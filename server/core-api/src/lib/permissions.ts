import { prisma } from '../database/index.js';

export type PermissionKey =
  | 'blog.create'
  | 'blog.edit'
  | 'blog.delete'
  | 'blog.needsApproval'
  | 'blog.approveActions'
  | 'media.access'
  | 'media.viewAll'
  | 'media.deleteDirect'
  | 'media.editDirect'
  | 'media.requestApproval'
  | 'media.approveActions'
  | 'courses.access'
  | 'books.access'
  | 'podcasts.access'
  | 'contentCategories.access'
  | 'exams.access'
  | 'achievements.access'
  | 'products.access'
  | 'coupons.access'
  | 'transactions.access'
  | 'orders.read'
  | 'users.access'
  | 'notifications.access'
  | 'contacts.access'
  | 'testimonials.access'
  | 'ai.access'
  | 'planner.access'
  | 'planner.flow.create'
  | 'planner.flow.delete'
  | 'planner.flow.execute'
  | 'planner.flow.export'
  | 'presets.access'
  | 'memory.access'
  | 'mcp.access'
  | 'settings.access'
  | 'backups.view'
  | 'backups.create'
  | 'backups.drill'
  | 'backups.restore';

export type RolePermissions = Record<PermissionKey, boolean>;
export type PermissionMap = Record<string, RolePermissions>;

export const PERMISSION_STORAGE_KEY = 'permissions';
const PERMISSIONS_CACHE_TTL_MS = 60 * 1000;

export const DEFAULT_PERMISSIONS: PermissionMap = {
  ADMIN: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': true,
    'blog.needsApproval': false,
    'blog.approveActions': true,
    'media.access': true,
    'media.viewAll': true,
    'media.deleteDirect': true,
    'media.editDirect': true,
    'media.requestApproval': false,
    'media.approveActions': true,
    'courses.access': true,
    'books.access': true,
    'podcasts.access': true,
    'contentCategories.access': true,
    'exams.access': true,
    'achievements.access': true,
    'products.access': true,
    'coupons.access': true,
    'transactions.access': true,
    'orders.read': true,
    'users.access': true,
    'notifications.access': true,
    'contacts.access': true,
    'testimonials.access': true,
    'ai.access': true,
    'planner.access': true,
    'planner.flow.create': true,
    'planner.flow.delete': true,
    'planner.flow.execute': true,
    'planner.flow.export': true,
    'presets.access': true,
    'memory.access': true,
    'mcp.access': true,
    'settings.access': true,
    'backups.view': true,
    'backups.create': true,
    'backups.drill': true,
    'backups.restore': true,
  },
  SUPER_WRITER: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': false,
    'blog.needsApproval': false,
    'blog.approveActions': true,
    'media.access': true,
    'media.viewAll': false,
    'media.deleteDirect': false,
    'media.editDirect': false,
    'media.requestApproval': true,
    'media.approveActions': true,
    'courses.access': true,
    'books.access': true,
    'podcasts.access': true,
    'contentCategories.access': true,
    'exams.access': true,
    'achievements.access': true,
    'products.access': true,
    'coupons.access': false,
    'transactions.access': false,
    'orders.read': false,
    'users.access': false,
    'notifications.access': true,
    'contacts.access': true,
    'testimonials.access': true,
    'ai.access': true,
    'planner.access': true,
    'planner.flow.create': true,
    'planner.flow.delete': false,
    'planner.flow.execute': true,
    'planner.flow.export': true,
    'presets.access': true,
    'memory.access': false,
    'mcp.access': false,
    'settings.access': false,
    'backups.view': false,
    'backups.create': false,
    'backups.drill': false,
    'backups.restore': false,
  },
  WRITER: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': false,
    'blog.needsApproval': true,
    'blog.approveActions': false,
    'media.access': true,
    'media.viewAll': false,
    'media.deleteDirect': false,
    'media.editDirect': false,
    'media.requestApproval': true,
    'media.approveActions': false,
    'courses.access': true,
    'books.access': true,
    'podcasts.access': true,
    'contentCategories.access': false,
    'exams.access': false,
    'achievements.access': false,
    'products.access': false,
    'coupons.access': false,
    'transactions.access': false,
    'orders.read': false,
    'users.access': false,
    'notifications.access': false,
    'contacts.access': false,
    'testimonials.access': true,
    'ai.access': true,
    'planner.access': false,
    'planner.flow.create': false,
    'planner.flow.delete': false,
    'planner.flow.execute': false,
    'planner.flow.export': false,
    'presets.access': false,
    'memory.access': false,
    'mcp.access': false,
    'settings.access': false,
    'backups.view': false,
    'backups.create': false,
    'backups.drill': false,
    'backups.restore': false,
  },
  AGENT: {
    'blog.create': true,
    'blog.edit': true,
    'blog.delete': false,
    'blog.needsApproval': true,
    'blog.approveActions': false,
    'media.access': true,
    'media.viewAll': true,
    'media.deleteDirect': false,
    'media.editDirect': false,
    'media.requestApproval': true,
    'media.approveActions': false,
    'courses.access': true,
    'books.access': true,
    'podcasts.access': true,
    'contentCategories.access': true,
    'exams.access': false,
    'achievements.access': false,
    'products.access': false,
    'coupons.access': false,
    'transactions.access': false,
    'orders.read': false,
    'users.access': false,
    'notifications.access': false,
    'contacts.access': false,
    'testimonials.access': false,
    'ai.access': true,
    'planner.access': true,
    'planner.flow.create': true,
    'planner.flow.delete': true,
    'planner.flow.execute': true,
    'planner.flow.export': true,
    'presets.access': true,
    'memory.access': true,
    'mcp.access': false,
    'settings.access': false,
    'backups.view': true,
    'backups.create': true,
    'backups.drill': true,
    'backups.restore': false,
  },
};

let cachedPermissions: PermissionMap | null = null;
let cachedPermissionsTimestamp = 0;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function getDefaultPermissions(): PermissionMap {
  return clone(DEFAULT_PERMISSIONS);
}

export function invalidatePermissionsCache(): void {
  cachedPermissions = null;
  cachedPermissionsTimestamp = 0;
}

export async function getPermissions(): Promise<PermissionMap> {
  const now = Date.now();
  if (
    cachedPermissions &&
    now - cachedPermissionsTimestamp < PERMISSIONS_CACHE_TTL_MS
  ) {
    return clone(cachedPermissions);
  }

  const defaults = getDefaultPermissions();

  try {
    const row = await prisma.setting.findUnique({
      where: { key: PERMISSION_STORAGE_KEY },
    });

    if (!row?.value) {
      cachedPermissions = defaults;
      cachedPermissionsTimestamp = now;
      return clone(defaults);
    }

    const stored = JSON.parse(row.value) as Partial<PermissionMap>;
    for (const [role, perms] of Object.entries(stored)) {
      if (!perms || typeof perms !== 'object') continue;
      const base = defaults[role] ?? defaults.WRITER;
      defaults[role] = { ...base, ...perms } as RolePermissions;
    }

    cachedPermissions = defaults;
    cachedPermissionsTimestamp = now;
    return clone(defaults);
  } catch {
    return defaults;
  }
}

export async function savePermissions(
  permissions: PermissionMap
): Promise<PermissionMap> {
  if (
    !permissions ||
    typeof permissions !== 'object' ||
    Array.isArray(permissions)
  ) {
    throw new Error('INVALID_PERMISSIONS_PAYLOAD');
  }

  const defaults = getDefaultPermissions();
  const normalized: PermissionMap = {};

  for (const [role, perms] of Object.entries(permissions)) {
    if (!perms || typeof perms !== 'object' || Array.isArray(perms)) continue;
    const base = defaults[role] ?? defaults.WRITER;
    normalized[role] = { ...base, ...perms } as RolePermissions;
  }

  const value = JSON.stringify(normalized);

  await prisma.setting.upsert({
    where: { key: PERMISSION_STORAGE_KEY },
    update: { value },
    create: { key: PERMISSION_STORAGE_KEY, value },
  });

  invalidatePermissionsCache();
  return normalized;
}

export async function hasPermission(
  role: string,
  permission: PermissionKey | string
): Promise<boolean> {
  const normalizedRole = (role || '').toUpperCase();
  if (!normalizedRole) return false;

  if (normalizedRole === 'ADMIN') {
    if (
      permission === 'blog.needsApproval' ||
      permission === 'media.requestApproval'
    ) {
      return false;
    }
    return true;
  }

  const perms = await getPermissions();
  return perms[normalizedRole]?.[permission as PermissionKey] ?? false;
}

export async function getRolePermissions(
  role: string
): Promise<RolePermissions> {
  const normalizedRole = (role || '').toUpperCase();
  const perms = await getPermissions();
  return perms[normalizedRole] ?? ({} as RolePermissions);
}
