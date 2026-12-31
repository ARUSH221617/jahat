import { auth } from "@/lib/auth";
import { guestRegex } from "@/lib/constants";
import { messagePage } from "@/app/(student)/learn/chat-data";
import { chatId } from "@/app/(student)/learn/chat-types";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const { searchParams } = new URL(request.url);
  const before = searchParams.get("before");
  const after = searchParams.get("after");
  const direction = before ? "before" : "after";
  const id = searchParams.get("cursor") || "";
  const createdAt = before || after;
  const user = (await auth())?.user;

  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return new Response(null, { status: 401, headers });
  }
  if (
    !chatId.test(roomId) ||
    (before && after) ||
    !createdAt ||
    !Number.isFinite(Date.parse(createdAt)) ||
    (id && !chatId.test(id))
  ) {
    return new Response(null, { status: 400, headers });
  }
  try {
    return Response.json(
      await messagePage(roomId, direction, { id, createdAt }),
      { headers },
    );
  } catch (error) {
    const status = (error as { status?: number }).status;
    return new Response(null, {
      status: status === 404 || status === 403 || status === 401 ? status : 502,
      headers,
    });
  }
}
