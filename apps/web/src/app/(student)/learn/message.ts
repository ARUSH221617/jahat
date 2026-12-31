"use server";
import { core, student } from "./data";
import { coreApiFetch } from "@/lib/api";
import {
  chatId,
  normalizeChatMessage,
  type ChatMessage,
} from "./chat-types";

export async function send(
  id: string,
  draft: {
    content: string;
    replyId?: string;
    clientMessageId: string;
    type?: "TEXT" | "IMAGE" | "VIDEO" | "AUDIO" | "VOICE" | "FILE";
    mediaUrl?: string | null;
    fileName?: string | null;
    fileSizeBytes?: number | null;
    audioDurationSec?: number | null;
    waveformSamples?: number[] | null;
  },
) {
  await student();
  const content = draft.content.trim();
  const type = draft.type ?? "TEXT";
  const hasAttachment = Boolean(draft.mediaUrl);
  if (
    (!content && !hasAttachment) ||
    content.length > 4000 ||
    !chatId.test(id) ||
    (draft.replyId && !chatId.test(draft.replyId))
  ) {
    return { error: "پیام یا پاسخ انتخاب‌شده معتبر نیست." };
  }
  try {
    const payload: Record<string, unknown> = {
      content: content || (type === "VOICE" ? "پیام صوتی" : draft.fileName || "پیوست"),
      replyToMessageId: draft.replyId,
      type,
      ...(hasAttachment
        ? {
            mediaUrl: draft.mediaUrl,
            fileName: draft.fileName ?? null,
            fileSizeBytes: draft.fileSizeBytes ?? null,
            audioDurationSec: draft.audioDurationSec ?? null,
            waveformSamples: draft.waveformSamples ?? null,
          }
        : {
            clientMessageId: draft.clientMessageId,
          }),
    };
    const res = await core<{ message: ChatMessage }>(
      `chat/rooms/${encodeURIComponent(id)}/messages`,
      payload,
    );
    return {
      message: normalizeChatMessage({
        ...res.message,
        clientMessageId: draft.clientMessageId,
        status: "sent",
      }),
    };
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 403 || status === 404) {
      return { error: "ارسال پیام در این گفتگو در دسترس نیست." };
    }
    if (status === 400) {
      return {
        error: "نتوانستیم پاسخ را ثبت کنیم. پیام را بدون انتخاب پاسخ بفرست.",
      };
    }
    return { error: "ارسال تأیید نشد. دوباره تلاش کن." };
  }
}

export async function markRead(id: string) {
  await student();
  if (!chatId.test(id)) return false;
  try {
    await core(`chat/messages/${encodeURIComponent(id)}/read`, {});
    return true;
  } catch {
    return false;
  }
}

export async function deleteMessage(roomId: string, messageId: string) {
  const user = await student();
  if (!chatId.test(roomId) || !chatId.test(messageId)) {
    return { error: "شناسهٔ پیام معتبر نیست." };
  }
  if (!process.env.INTERNAL_SERVICE_KEY) {
    return { error: "سرویس گفتگو در دسترس نیست." };
  }
  try {
    await coreApiFetch(
      `/api/v1/chat/rooms/${encodeURIComponent(roomId)}/messages/${encodeURIComponent(messageId)}`,
      {
        method: "DELETE",
        forwardAuth: false,
        headers: { "x-user-id": user.id },
        cache: "no-store",
      },
    );
    return { success: true };
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status === 403) return { error: "اجازهٔ حذف این پیام را نداری." };
    if (status === 404) return { error: "این پیام یافت نشد." };
    return { error: "حذف پیام انجام نشد. دوباره تلاش کن." };
  }
}
