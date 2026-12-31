import "server-only";
import { core } from "./data";
import { normalizeChatMessage, type ChatMessage, type MessagePage } from "./chat-types";

export async function messagePage(
  roomId: string,
  direction: "before" | "after",
  cursor: Pick<ChatMessage, "id" | "createdAt">,
): Promise<MessagePage> {
  const query = new URLSearchParams({
    [direction]: cursor.createdAt,
    [`${direction}Id`]: cursor.id,
  });
  const data = await core<MessagePage>(
    `chat/rooms/${encodeURIComponent(roomId)}/messages?${query}`,
  );
  return {
    hasMore: Boolean(data.hasMore),
    messages: (data.messages ?? []).map(normalizeChatMessage),
  };
}
