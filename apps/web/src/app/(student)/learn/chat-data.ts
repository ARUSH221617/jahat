import "server-only";
import { core } from "./data";
import type { ChatMessage, MessagePage } from "./chat-types";

export function messagePage(
  roomId: string,
  direction: "before" | "after",
  cursor: Pick<ChatMessage, "id" | "createdAt">,
) {
  const query = new URLSearchParams({
    [direction]: cursor.createdAt,
    [`${direction}Id`]: cursor.id,
  });
  return core<MessagePage>(
    `chat/rooms/${encodeURIComponent(roomId)}/messages?${query}`,
  );
}
