import { db } from "@/lib/db";
import { randomUUID, randomBytes } from "crypto";

/**
 * V1 delivery — session/device Deny control.
 * Policy (from docs/v1/web_prd.md):
 *   - max 3 registered devices per user
 *   - max 2 concurrent sessions per device
 * On exceeding either limit a Deny error is raised and the caller must
 * render the browser-blocking Deny page instead of allowing playback.
 */

export const MAX_DEVICES_PER_USER = 3;
export const MAX_SESSIONS_PER_DEVICE = 2;
export const SESSION_EXPIRY_MS = 12 * 60 * 60 * 1000; // 12h idle

export class DeviceDeniedError extends Error {
  reason: "too_many_devices" | "too_many_sessions";
  constructor(reason: "too_many_devices" | "too_many_sessions") {
    super(reason === "too_many_devices"
      ? `حداکثر ${MAX_DEVICES_PER_USER} دستگاه مجاز است`
      : `حداکثر ${MAX_SESSIONS_PER_DEVICE} نشست همزمان مجاز است`);
    this.name = "DeviceDeniedError";
    this.reason = reason;
  }
}

export interface RegisterResult {
  device: { id: string; fingerprint: string; name: string | null };
  session: { sessionToken: string; expiresAt: Date };
}

/**
 * Void any expired sessions for a user before enforcing limits so stale
 * rows never block a legitimate login.
 */
async function cleanExpiredSessions(userId: string): Promise<void> {
  await db.deviceSession.deleteMany({
    where: { userId, expiresAt: { lt: new Date() } },
  });
}

/**
 * Register a device + open a session under the Deny policy. Uses a
 * serializable transaction so two concurrent launches cannot both slip
 * past the device/session caps.
 */
export async function registerDeviceSession(opts: {
  userId: string;
  fingerprint: string;
  name?: string;
}): Promise<RegisterResult> {
  const { userId, fingerprint, name } = opts;

  const result = await db.$transaction(
    async (tx) => {
      await cleanExpiredSessions(userId);

      let device = await tx.device.findUnique({
        where: { userId_fingerprint: { userId, fingerprint } },
      });

      if (!device) {
        const deviceCount = await tx.device.count({ where: { userId } });
        if (deviceCount >= MAX_DEVICES_PER_USER) {
          throw new DeviceDeniedError("too_many_devices");
        }
        device = await tx.device.create({
          data: {
            userId,
            fingerprint,
            name: name?.slice(0, 64) || null,
          },
        });
      } else if (name && device.name !== name) {
        device = await tx.device.update({
          where: { id: device.id },
          data: { name: name.slice(0, 64) },
        });
      }

      const activeCount = await tx.deviceSession.count({
        where: { deviceId: device.id },
      });
      if (activeCount >= MAX_SESSIONS_PER_DEVICE) {
        throw new DeviceDeniedError("too_many_sessions");
      }

      const sessionToken = randomBytes(32).toString("hex");
      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + SESSION_EXPIRY_MS);

      const session = await tx.deviceSession.create({
        data: {
          deviceId: device.id,
          userId,
          sessionToken,
          startedAt: createdAt,
          lastActiveAt: createdAt,
          expiresAt,
        },
      });

      return { device, session };
    },
    { isolationLevel: "Serializable" },
  );

  return {
    device: {
      id: result.device.id,
      fingerprint: result.device.fingerprint,
      name: result.device.name,
    },
    session: {
      sessionToken: result.session.sessionToken,
      expiresAt: result.session.expiresAt,
    },
  };
}

/** Return the active session for a token, or null. */
export async function getSession(
  sessionToken: string,
): Promise<{ id: string; deviceId: string; userId: string } | null> {
  const session = await db.deviceSession.findUnique({
    where: { sessionToken },
    select: { id: true, deviceId: true, userId: true, expiresAt: true },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.deviceSession.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session;
}

/** Update lastActiveAt for a live session (heartbeat). */
export async function touchSession(sessionToken: string): Promise<void> {
  await db.deviceSession.update({
    where: { sessionToken },
    data: { lastActiveAt: new Date() },
  }).catch(() => {});
}

/** Refresh a session's expiry (renew-on-activity). */
export async function renewSession(sessionToken: string): Promise<void> {
  const expiresAt = new Date(Date.now() + SESSION_EXPIRY_MS);
  await db.deviceSession
    .update({
      where: { sessionToken },
      data: { expiresAt, lastActiveAt: new Date() },
    })
    .catch(() => {});
}

export async function revokeSession(sessionToken: string): Promise<void> {
  await db.deviceSession.deleteMany({ where: { sessionToken } });
}

export async function revokeDevice(
  deviceId: string,
  userId: string,
): Promise<void> {
  await db.$transaction([
    db.deviceSession.deleteMany({ where: { deviceId, userId } }),
    db.device.deleteMany({ where: { id: deviceId, userId } }),
  ]);
}

export async function listDevices(userId: string) {
  const devices = await db.device.findMany({
    where: { userId },
    orderBy: { lastSeenAt: "desc" },
    include: {
      sessions: {
        select: {
          id: true,
          startedAt: true,
          lastActiveAt: true,
          expiresAt: true,
        },
      },
    },
  });
  return devices.map((d) => ({
    id: d.id,
    name: d.name,
    fingerprint: d.fingerprint,
    lastSeenAt: d.lastSeenAt,
    createdAt: d.createdAt,
    online: d.sessions.some(
      (s) => s.expiresAt > new Date() && s.lastActiveAt > new Date(Date.now() - 5 * 60 * 1000),
    ),
    sessionCount: d.sessions.length,
    limit: MAX_SESSIONS_PER_DEVICE,
  }));
}

/**
 * Normalize a client-supplied device claim (persisted in localStorage).
 * The client owns a stable id; we just validate/normalize it here.
 */
export function normalizeFingerprint(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned || cleaned.length < 8 || cleaned.length > 128) {
    throw new DeviceDeniedError("too_many_devices");
  }
  // Only allow a conservative charset to avoid path/unusual id abuse.
  if (!/^[A-Za-z0-9._:-]+$/.test(cleaned)) {
    throw new DeviceDeniedError("too_many_devices");
  }
  return cleaned;
}
