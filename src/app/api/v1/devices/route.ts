import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import {
  registerDeviceSession,
  DeviceDeniedError,
  getSession,
  revokeDevice,
  listDevices,
  normalizeFingerprint,
  MAX_DEVICES_PER_USER,
  MAX_SESSIONS_PER_DEVICE,
} from "@/lib/v1/devices";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/devices — list the signed-in user's devices + live session count.
 * POST /api/v1/devices — register a device + open a session (Deny policy).
 * DELETE /api/v1/devices?deviceId=... — revoke a device (kills its sessions).
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const devices = await listDevices(session.user.id);
  return NextResponse.json({
    devices,
    limits: { maxDevices: MAX_DEVICES_PER_USER, maxSessionsPerDevice: MAX_SESSIONS_PER_DEVICE },
  });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { fingerprint?: string; name?: string; sessionToken?: string };
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const userId = session.user.id;

  // Renew-alive: a returning session just refreshes expiry instead of a new slot.
  if (body.sessionToken) {
    const live = await getSession(body.sessionToken);
    if (live && live.userId === userId) {
      await db.deviceSession.update({
        where: { id: live.id },
        data: { expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000), lastActiveAt: new Date() },
      });
      return NextResponse.json({ renewed: true });
    }
  }

  if (!body.fingerprint) {
    return NextResponse.json({ error: "fingerprint is required" }, { status: 400 });
  }

  let fingerprint: string;
  try {
    fingerprint = normalizeFingerprint(body.fingerprint);
  } catch (err) {
    if (err instanceof DeviceDeniedError) {
      return NextResponse.json({ error: err.message, code: err.reason }, { status: 403 });
    }
    return NextResponse.json({ error: "invalid fingerprint" }, { status: 400 });
  }

  try {
    const result = await registerDeviceSession({
      userId,
      fingerprint,
      name: body.name,
    });
    return NextResponse.json(
      {
        device: result.device,
        session: result.session,
        limits: { maxDevices: MAX_DEVICES_PER_USER, maxSessionsPerDevice: MAX_SESSIONS_PER_DEVICE },
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof DeviceDeniedError) {
      return NextResponse.json({ error: err.message, code: err.reason }, { status: 403 });
    }
    console.error("register device error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const deviceId = request.nextUrl.searchParams.get("deviceId");
  if (!deviceId) {
    return NextResponse.json({ error: "deviceId is required" }, { status: 400 });
  }
  await revokeDevice(deviceId, session.user.id);
  return NextResponse.json({ ok: true });
}
