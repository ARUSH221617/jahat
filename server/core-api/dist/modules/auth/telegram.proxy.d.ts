import type { Agent } from 'node:http';
/**
 * Returns an HTTP/HTTPS/SOCKS Agent if a proxy URL is provided or configured in the environment.
 * If the proxy URL is empty, undefined, or whitespace-only, returns undefined (direct connection).
 */
export declare function getTelegramProxyAgent(proxyUrl?: string): Agent | undefined;
export interface TelegramApiResponse<T = unknown> {
    ok: boolean;
    result?: T;
    description?: string;
    error_code?: number;
}
/**
 * Sends a POST request to Telegram Bot API.
 * Uses proxy agent when configured, otherwise performs direct fetch.
 */
export declare function sendTelegramApiRequest<T = unknown>(botToken: string, method: string, payload: Record<string, unknown>, proxyUrl?: string): Promise<TelegramApiResponse<T>>;
