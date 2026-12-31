import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";
import { guestRegex } from "@/lib/constants";
import { chatId } from "@/app/(student)/learn/chat-types";

const headers = { "Cache-Control": "private, no-store" };

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ roomId: string; messageId: string }> },
) {
  const { roomId, messageId } = await params;
  const user = (await auth())?.user;
  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return new Response(null, { status: 401, headers });
  }
  if (!chatId.test(roomId) || !chatId.test(messageId)) {
    return Response.json({ error: "INVALID_ID" }, { status: 400, headers });
  }
  if (!process.env.INTERNAL_SERVICE_KEY) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }

  try {
    const data = await coreApiFetch<{ success?: boolean; messageId?: string }>(
      `/api/v1/chat/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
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
    return Response.json(
      { success: true, messageId: data.messageId || messageId },
      { headers },
    );
  } catch (error) {
    const status = (error as { status?: number }).status;
    return Response.json(
      { error: "FAILED_TO_DELETE_MESSAGE" },
      { status: status === 401 || status === 403 || status === 404 ? status : 502, headers },
    );
  }
}
