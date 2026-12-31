import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";
import { guestRegex } from "@/lib/constants";
import { chatId } from "@/app/(student)/learn/chat-types";

const headers = { "Cache-Control": "private, no-store" };

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const user = (await auth())?.user;
  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return new Response(null, { status: 401, headers });
  }
  if (!chatId.test(roomId)) {
    return Response.json({ error: "INVALID_ROOM_ID" }, { status: 400, headers });
  }
  if (!process.env.INTERNAL_SERVICE_KEY) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }

  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope");
  const endpoint =
    scope === "messages"
      ? `/api/v1/chat/rooms/${encodeURIComponent(roomId)}/messages`
      : `/api/v1/chat/rooms/${encodeURIComponent(roomId)}`;

  try {
    const data = await coreApiFetch<{ success?: boolean; roomId?: string }>(
      endpoint,
      {
        method: "DELETE",
        forwardAuth: false,
        headers: {
          "x-user-id": user.id,
          ...(user.role ? { "x-user-role": String(user.role).toUpperCase() } : {}),
        },
        cache: "no-store",
      },
    );
    return Response.json({ success: true, roomId: data.roomId || roomId }, { headers });
  } catch (error) {
    const status = (error as { status?: number }).status;
    return Response.json(
      { error: "FAILED_TO_DELETE" },
      { status: status === 401 || status === 403 || status === 404 ? status : 502, headers },
    );
  }
}
