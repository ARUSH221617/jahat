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

export function convertToUIMessages(messages: DBMessage[]): ChatMessage[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role as "user" | "assistant" | "system",
    parts: message.parts as UIMessagePart<CustomUIDataTypes, ChatTools>[],
    metadata: {
      createdAt: formatISO(message.createdAt),
    },
  }));
}

export function getTextFromMessage(message: ChatMessage | UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => (part as { type: "text"; text: string }).text)
    .join("");
}
