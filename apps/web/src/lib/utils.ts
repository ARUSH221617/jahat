import { type ClassValue, clsx } from "clsx";
import type {
  CoreAssistantMessage,
  CoreToolMessage,
  UIMessage,
  UIMessagePart,
} from 'ai';
import { formatISO } from 'date-fns';
import { twMerge } from 'tailwind-merge';
import type { Message as DBMessage, Document } from '@prisma/client';
import { ChatSDKError, type ErrorCode } from './errors';
import type { ChatMessage, ChatTools, CustomUIDataTypes } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Format a price stored in IRR according to currency setting (IRT vs IRR).
 * Database prices are always in IRR (Rial).
 * IRT (Toman) = price / 10 with "تومان" suffix.
 * IRR (Rial) = price with "ریال" suffix.
 */
export function formatCurrency(priceInIRR: number, currency: string = "IRR"): string {
  if (!priceInIRR || priceInIRR === 0) return "رایگان";
  const isIRT = (currency || "").toUpperCase() === "IRT";
  const displayValue = isIRT ? Math.floor(priceInIRR / 10) : priceInIRR;
  const unit = isIRT ? "تومان" : "ریال";
  return `${displayValue.toLocaleString("fa-IR")} ${unit}`;
}

export function convertFromIRR(priceInIRR: number, currency: string = "IRR"): {
  value: number;
  unit: string;
  formatted: string;
} {
  const isIRT = (currency || "").toUpperCase() === "IRT";
  const unit = isIRT ? "تومان" : "ریال";
  if (!priceInIRR || priceInIRR === 0) {
    return { value: 0, unit, formatted: "رایگان" };
  }
  const value = isIRT ? Math.floor(priceInIRR / 10) : priceInIRR;
  return {
    value,
    unit,
    formatted: `${value.toLocaleString("fa-IR")} ${unit}`,
  };
}


/**
 * Calculates estimated reading time for a piece of content.
 * Strips HTML tags, counts words, and divides by 200 wpm
 * (average Persian/Farsi reading speed).
 *
 * @param content - Raw HTML or plain text content of the post.
 * @returns A Persian-numeral string like "مطالعه ۵ دقیقه‌ای".
 */
export function calcReadTime(content: string): string {
  const plainText = content.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const wordCount = plainText ? plainText.split(" ").length : 0;
  const minutes = Math.max(1, Math.round(wordCount / 200));
  const fa = minutes.toLocaleString("fa-IR");
  return `مطالعه ${fa} دقیقه‌ای`;
}

/**
 * Checks whether a string is a renderable image source for `next/image`
 * (absolute URL, root-relative path, or inline/data blob).
 *
 * Guards against malformed values that crash the renderer — e.g. an AI image
 * prompt accidentally stored in a thumbnail field.
 */
export function isValidImageSrc(src?: string | null): src is string {
  if (!src) return false;
  const value = src.trim();
  if (!value || /\s/.test(value)) return false;
  return (
    value.startsWith("/") ||
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("data:image/") ||
    value.startsWith("blob:")
  );
}

/**
 * Returns a renderable image source, falling back to `fallback` when the
 * stored value is empty or not a valid image src.
 */
export function resolveImageSrc(
  src?: string | null,
  fallback: string = "/placeholder.svg"
): string {
  return isValidImageSrc(src) ? src.trim() : fallback;
}

export const fetcher = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("An error occurred while fetching the data.");
  }
  return response.json();
};

export function generateUUID(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function fetchWithErrorHandlers(
  input: RequestInfo | URL,
  init?: RequestInit
) {
  try {
    const response = await fetch(input, init);

    if (!response.ok) {
      let code: ErrorCode = "bad_request:api";
      let cause: string | undefined;

      try {
        const parsed = await response.json();
        code = (parsed?.code as ErrorCode) || code;
        cause = parsed?.cause;
      } catch {
        cause = "Invalid error response from server.";
      }

      throw new ChatSDKError(code, cause);
    }

    return response;
  } catch (error: unknown) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      throw new ChatSDKError("offline:chat");
    }

    throw error;
  }
}

export function getLocalStorage(key: string) {
  if (typeof window !== "undefined") {
    return JSON.parse(localStorage.getItem(key) || "[]");
  }
  return [];
}

type ResponseMessageWithoutId = CoreToolMessage | CoreAssistantMessage;
type ResponseMessage = ResponseMessageWithoutId & { id: string };

export function getMostRecentUserMessage(messages: UIMessage[]) {
  const userMessages = messages.filter((message) => message.role === "user");
  return userMessages.at(-1);
}

export function getDocumentTimestampByIndex(
  documents: Document[],
  index: number
) {
  if (!documents) {
    return new Date();
  }
  if (index > documents.length) {
    return new Date();
  }

  return documents[index].createdAt;
}

export function getTrailingMessageId({
  messages,
}: {
  messages: ResponseMessage[];
}): string | null {
  const trailingMessage = messages.at(-1);

  if (!trailingMessage) {
    return null;
  }

  return trailingMessage.id;
}

export function sanitizeText(text: string) {
  return text.replace("<has_function_call>", "");
}

/**
 * Auto-detects whether text is predominantly RTL (Persian, Arabic, Hebrew, Urdu) or LTR (English, etc.)
 * based on the first character with strong directionality (Unicode Bidirectional Algorithm).
 */
export function getTextDirection(text?: string | null): "rtl" | "ltr" {
  if (!text) return "rtl";
  const match = text.match(
    /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]|(?:[A-Za-z\u00C0-\u024F\u1E00-\u1EFF])/
  );
  if (!match) return "rtl";
  const charCode = match[0].charCodeAt(0);
  if (
    (charCode >= 0x0591 && charCode <= 0x07FF) ||
    (charCode >= 0xFB1D && charCode <= 0xFDFD) ||
    (charCode >= 0xFE70 && charCode <= 0xFEFC)
  ) {
    return "rtl";
  }
  return "ltr";
}

export function convertToUIMessages(messages: DBMessage[]): ChatMessage[] {
  return messages.map((message) => {
    let parts: UIMessagePart<CustomUIDataTypes, ChatTools>[] = [];

    if (Array.isArray(message.parts)) {
      parts = message.parts
        .map((p: any) => {
          if (!p) return null;
          if (typeof p === "string") {
            return { type: "text", text: p };
          }
          if (typeof p === "object") {
            if (p.type) {
              return p;
            }
            if (p.text !== undefined) {
              return { type: "text", text: String(p.text) };
            }
            if (p.content !== undefined) {
              return { type: "text", text: String(p.content) };
            }
            if (p.message !== undefined) {
              return { type: "text", text: String(p.message) };
            }
            return { type: "text", text: JSON.stringify(p) };
          }
          return { type: "text", text: String(p) };
        })
        .filter(Boolean) as UIMessagePart<CustomUIDataTypes, ChatTools>[];
    } else if (typeof message.parts === "string") {
      parts = [{ type: "text", text: message.parts }];
    } else if (message.parts && typeof message.parts === "object") {
      const p: any = message.parts;
      if (p.type) {
        parts = [p];
      } else {
        parts = [{ type: "text", text: p.text || p.content || p.message || JSON.stringify(p) }];
      }
    }

    if (parts.length === 0 && Array.isArray(message.attachments) && message.attachments.length > 0) {
      for (const att of message.attachments as any[]) {
        if (att?.url) {
          parts.push({
            type: "file",
            url: att.url,
            filename: att.name || "attachment",
            mediaType: att.type === "VOICE" ? "audio/m4a" : "application/octet-stream",
          } as any);
        }
      }
    }

    if (parts.length === 0) {
      parts = [{ type: "text", text: "" }];
    }

    return {
      id: message.id,
      role: message.role as "user" | "assistant" | "system",
      parts,
      metadata: {
        createdAt: formatISO(message.createdAt),
      },
    };
  });
}

export function getTextFromMessage(message: ChatMessage | UIMessage): string {
  if (!message || !message.parts) return "";
  return message.parts
    .filter((part: any) => part && (part.type === "text" || !part.type))
    .map((part: any) => (part.text ?? part.content ?? ""))
    .join("");
}
