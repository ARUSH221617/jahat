export type ChatMessageStatus = "pending" | "sent" | "failed" | "DELIVERED" | "SENT" | "READ";

export type ChatMessage = {
  id: string;
  content: string;
  senderName: string;
  senderAvatar?: string | null;
  isFromMe: boolean;
  type: string;
  createdAt: string;
  replyToMessageId?: string | null;
  replyToMessageSnippet: string | null;
  mediaUrl?: string | null;
  attachmentUrl?: string | null;
  fileName?: string | null;
  attachmentName?: string | null;
  fileSizeBytes?: number | null;
  attachmentMime?: string | null;
  audioDurationSec?: number | null;
  durationSeconds?: number | null;
  waveformSamples?: number[] | null;
  waveform?: number[] | null;
  isAi?: boolean;
  status?: ChatMessageStatus;
  clientMessageId?: string;
};

export type MessagePage = {
  messages: ChatMessage[];
  hasMore: boolean;
};

export type ChatCategory = "all" | "group" | "direct" | "channel" | "support" | "ai";

export type ChatRoomSummary = {
  id: string;
  title: string;
  subtitle: string | null;
  avatarUrl?: string | null;
  type: string;
  unreadCount: number;
  isAi: boolean;
  isOnline?: boolean;
  canWrite: boolean;
  lastMessage: Pick<ChatMessage, "createdAt" | "content" | "isFromMe"> | null;
  updatedAt?: string;
};

export type LookupUser = {
  id: string;
  name: string;
  mobile: string;
  avatarUrl: string | null;
};

export const chatId = /^[\w-]{1,128}$/;

export function normalizeChatMessage(raw: ChatMessage): ChatMessage {
  const mediaUrl = raw.mediaUrl ?? raw.attachmentUrl ?? null;
  const fileName = raw.fileName ?? raw.attachmentName ?? null;
  const durationSeconds = raw.durationSeconds ?? raw.audioDurationSec ?? null;
  const waveform = raw.waveform ?? raw.waveformSamples ?? null;
  return {
    ...raw,
    mediaUrl,
    attachmentUrl: mediaUrl,
    fileName,
    attachmentName: fileName,
    durationSeconds,
    audioDurationSec: durationSeconds,
    waveform,
    waveformSamples: waveform,
    status: raw.status ?? "sent",
  };
}
