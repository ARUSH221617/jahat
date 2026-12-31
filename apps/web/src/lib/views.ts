import "server-only";
import crypto from "node:crypto";
import { z } from "zod";

export const VIEW_ENTITY_TYPES = [
  "COURSE",
  "LESSON",
  "POST",
  "BOOK",
  "PODCAST",
  "PRODUCT",
  "PAGE",
] as const;

export type ViewEntityType = (typeof VIEW_ENTITY_TYPES)[number];

export const VIEW_DEDUP_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
export const VIEW_SESSION_COOKIE = "jahat_vid";

export const trackViewSchema = z.object({
  entityType: z.enum(VIEW_ENTITY_TYPES),
  entityId: z.string().trim().min(1).max(255),
  routePath: z.string().trim().min(1).max(512),
  queryString: z.string().max(1024).optional().nullable(),
  source: z.string().max(100).optional().nullable(),
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
});

const BOT_UA_REGEX =
  /bot|crawler|spider|crawling|headlesschrome|lighthouse|pingdom|uptime|gtmetrix|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot/i;

export function isBotUserAgent(userAgent?: string | null): boolean {
  if (!userAgent) return false;
  return BOT_UA_REGEX.test(userAgent);
}

export function detectDeviceType(userAgent?: string | null): string {
  if (!userAgent) return "unknown";
  if (isBotUserAgent(userAgent)) return "bot";
  if (/jahat.*app|dart|flutter/i.test(userAgent)) return "app";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(userAgent)) {
    return "tablet";
  }
  if (/mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(userAgent)) {
    return "mobile";
  }
  return "desktop";
}

export function hashIpAddress(ip?: string | null): string | null {
  if (!ip) return null;
  const normalized = ip.split(",")[0]?.trim();
  if (!normalized) return null;
  const salt = process.env.VIEW_HASH_SALT || process.env.NEXTAUTH_SECRET || "jahat-view-salt";
  return crypto.createHash("sha256").update(`${salt}:${normalized}`).digest("hex").slice(0, 32);
}
