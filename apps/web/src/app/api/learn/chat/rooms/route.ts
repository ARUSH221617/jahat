import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";
import { guestRegex } from "@/lib/constants";
import type { ChatRoomSummary } from "@/app/(student)/learn/chat-types";

const headers = { "Cache-Control": "private, no-store" };

async function verifiedUser(): Promise<{
  id: string;
  role?: string | null;
  name?: string | null;
  mobile?: string | null;
} | null> {
  const user = (await auth())?.user;
  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return null;
  }
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    mobile: user.mobile,
  };
}

export async function GET(request: Request) {
  const user = await verifiedUser();
  if (!user) return new Response(null, { status: 401, headers });
  if (!process.env.INTERNAL_SERVICE_KEY) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }

  const { searchParams } = new URL(request.url);
  const category = (searchParams.get("category") || "all").toLowerCase();
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  try {
    const data = await coreApiFetch<{ rooms: ChatRoomSummary[] }>(
      "/api/v1/chat/rooms?limit=100",
      {
        forwardAuth: false,
        headers: { "x-user-id": user.id },
        cache: "no-store",
      },
    );

    let rooms = Array.isArray(data.rooms) ? data.rooms : [];
    if (category === "ai") {
      rooms = rooms.filter((r) => r.isAi || r.type === "AI");
    } else if (category === "group") {
      rooms = rooms.filter((r) => !r.isAi && r.type === "GROUP");
    } else if (category === "direct") {
      rooms = rooms.filter((r) => !r.isAi && r.type === "DIRECT");
    } else if (category === "channel") {
      rooms = rooms.filter((r) => !r.isAi && r.type === "CHANNEL");
    } else if (category === "support") {
      rooms = rooms.filter(
        (r) =>
          !r.isAi &&
          (r.type === "SUPPORT" || /پشتیبانی|support/i.test(r.title)),
      );
    }

    if (q) {
      rooms = rooms.filter((r) => {
        const hay = `${r.title} ${r.subtitle ?? ""} ${r.lastMessage?.content ?? ""}`.toLowerCase();
        return hay.includes(q);
      });
    }

    return Response.json({ rooms }, { headers });
  } catch (error) {
    const status = (error as { status?: number }).status;
    return Response.json(
      { error: "FAILED_TO_LIST_ROOMS" },
      { status: status === 401 || status === 403 ? status : 502, headers },
    );
  }
}

export async function POST(request: Request) {
  const user = await verifiedUser();
  if (!user) return new Response(null, { status: 401, headers });
  if (!process.env.INTERNAL_SERVICE_KEY) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }

  let body: {
    mode?: "ai" | "direct" | "support" | "group" | "channel";
    type?: string;
    title?: string;
    subtitle?: string;
    targetUserId?: string;
    targetMobile?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "INVALID_JSON" }, { status: 400, headers });
  }

  const mode = (body.mode || body.type || "direct").toLowerCase();
  const isAdmin = String(user.role || "").toUpperCase() === "ADMIN";

  let payload: Record<string, unknown>;
  if (mode === "ai") {
    payload = {
      type: "DIRECT",
      title: body.title?.trim() || "گفتگو با جهت‌یار (هوش مصنوعی)",
      subtitle: body.subtitle?.trim() || "مربی هوش مصنوعی ۲۴ ساعته",
      visibility: "private",
    };
  } else if (mode === "support") {
    payload = {
      type: isAdmin ? "SUPPORT" : "DIRECT",
      title: body.title?.trim() || "پشتیبانی آموزشی جهت",
      subtitle: body.subtitle?.trim() || "ارتباط با تیم پشتیبانی",
      visibility: "private",
    };
  } else if ((mode === "group" || mode === "channel") && isAdmin) {
    payload = {
      type: mode.toUpperCase(),
      title: body.title?.trim() || (mode === "group" ? "گروه جدید" : "کانال جدید"),
      subtitle: body.subtitle?.trim() || undefined,
      visibility: "public",
    };
  } else {
    payload = {
      type: "DIRECT",
      ...(body.targetUserId ? { targetUserId: body.targetUserId } : {}),
      ...(body.targetMobile ? { targetMobile: body.targetMobile } : {}),
      ...(body.title ? { title: body.title.trim() } : {}),
      ...(body.subtitle ? { subtitle: body.subtitle.trim() } : {}),
      visibility: "private",
    };
  }

  try {
    const res = await coreApiFetch<{ room: ChatRoomSummary }>(
      "/api/v1/chat/rooms",
      {
        method: "POST",
        forwardAuth: false,
        headers: {
          "x-user-id": user.id,
          ...(user.role ? { "x-user-role": String(user.role).toUpperCase() } : {}),
          ...(user.name ? { "x-user-name": encodeURIComponent(user.name) } : {}),
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      },
    );
    const room = res.room
      ? {
          ...res.room,
          isAi: mode === "ai" ? true : Boolean(res.room.isAi),
          canWrite: mode === "ai" ? false : res.room.canWrite ?? true,
        }
      : res.room;
    return Response.json({ room }, { status: 201, headers });
  } catch (error) {
    const err = error as { status?: number; message?: string };
    return Response.json(
      { error: err.message || "FAILED_TO_CREATE_ROOM" },
      {
        status:
          err.status && err.status >= 400 && err.status < 500
            ? err.status
            : 502,
        headers,
      },
    );
  }
}
