"use server";
import { core, student } from "./data";
import { chatId, type ChatMessage } from "./chat-types";

export async function send(
  id: string,
  draft: { content: string; replyId?: string; clientMessageId: string },
) {
  await student();
  const content = draft.content.trim();
  if (
    !content ||
    content.length > 4000 ||
    !chatId.test(id) ||
    (draft.replyId && !chatId.test(draft.replyId))
  ) {
    return { error: "پیام یا پاسخ انتخاب‌شده معتبر نیست." };
  }
  try {
    return await core<{ message: ChatMessage }>(`chat/rooms/${id}/messages`, {
      content,
      replyToMessageId: draft.replyId,
      clientMessageId: draft.clientMessageId,
    });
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
    await core(`chat/messages/${id}/read`, {});
    return true;
  } catch {
    return false;
  }
}
