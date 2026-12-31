export type ChatMessage = {
  id: string;
  content: string;
  senderName: string;
  isFromMe: boolean;
  type: string;
  createdAt: string;
  replyToMessageSnippet: string | null;
};

export type MessagePage = {
  messages: ChatMessage[];
  hasMore: boolean;
};

export type ChatRoomSummary = {
  id: string;
  title: string;
  subtitle: string | null;
  type: string;
  unreadCount: number;
  isAi: boolean;
  canWrite: boolean;
  lastMessage: Pick<ChatMessage, "createdAt" | "content" | "isFromMe"> | null;
};

export const chatId = /^[\w-]{1,128}$/;
