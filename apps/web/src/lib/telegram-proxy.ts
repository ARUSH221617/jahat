import type { Agent } from "http";
import https from "https";

/**
 * Returns an HTTP/HTTPS/SOCKS Agent if a proxy URL is provided or configured in the environment.
 * If the proxy URL is empty, undefined, or whitespace-only, returns undefined (direct connection).
 */
export async function getTelegramProxyAgent(proxyUrl?: string): Promise<Agent | undefined> {
  const url =
    proxyUrl ||
    process.env.TELEGRAM_PROXY ||
    process.env.TELEGRAM_PROXY_URL ||
    process.env.HTTPS_PROXY ||
    process.env.HTTP_PROXY;

  if (!url || !url.trim()) {
    return undefined;
  }

  const cleanUrl = url.trim();
  if (/^socks/i.test(cleanUrl)) {
    const { SocksProxyAgent } = await import("socks-proxy-agent");
    return new SocksProxyAgent(cleanUrl) as unknown as Agent;
  }

  const httpUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `http://${cleanUrl}`;
  const { HttpsProxyAgent } = await import("https-proxy-agent");
  return new HttpsProxyAgent(httpUrl) as unknown as Agent;
}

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
export async function sendTelegramApiRequest<T = unknown>(
  botToken: string,
  method: string,
  payload: Record<string, unknown>,
  proxyUrl?: string
): Promise<TelegramApiResponse<T>> {
  const agent = await getTelegramProxyAgent(proxyUrl);

  if (!agent) {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as TelegramApiResponse<T>;
  }

  return new Promise((resolve, reject) => {
    const bodyStr = JSON.stringify(payload);
    const req = https.request(
      `https://api.telegram.org/bot${botToken}/${method}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(bodyStr),
        },
        agent,
        timeout: 15000,
      },
      (res) => {
        let rawData = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          rawData += chunk;
        });
        res.on("end", () => {
          try {
            const parsed = JSON.parse(rawData) as TelegramApiResponse<T>;
            resolve(parsed);
          } catch {
            reject(new Error(`Failed to parse Telegram response: ${rawData}`));
          }
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Telegram request timed out"));
    });

    req.on("error", (err) => {
      reject(err);
    });

    req.write(bodyStr);
    req.end();
  });
}

