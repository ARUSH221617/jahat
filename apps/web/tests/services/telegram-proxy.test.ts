/**
 * @jest-environment node
 */

jest.mock("https-proxy-agent", () => ({
  HttpsProxyAgent: jest.fn().mockImplementation((url: string) => ({
    proxyUrl: url,
    isHttpsProxy: true,
  })),
}));

jest.mock("socks-proxy-agent", () => ({
  SocksProxyAgent: jest.fn().mockImplementation((url: string) => ({
    proxyUrl: url,
    isSocksProxy: true,
  })),
}));

import { getTelegramProxyAgent, sendTelegramApiRequest } from "@/lib/telegram-proxy";
import TelegramOTPService from "@/services/TelegramOtp";

describe("Telegram Proxy Helper", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.TELEGRAM_PROXY;
    delete process.env.TELEGRAM_PROXY_URL;
    delete process.env.HTTPS_PROXY;
    delete process.env.HTTP_PROXY;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe("getTelegramProxyAgent", () => {
    it("returns undefined when proxyUrl is empty, undefined, or whitespace (direct connect)", async () => {
      expect(await getTelegramProxyAgent()).toBeUndefined();
      expect(await getTelegramProxyAgent("")).toBeUndefined();
      expect(await getTelegramProxyAgent("   ")).toBeUndefined();
    });

    it("returns undefined when environment variable is empty or whitespace", async () => {
      process.env.TELEGRAM_PROXY = "";
      expect(await getTelegramProxyAgent()).toBeUndefined();

      process.env.TELEGRAM_PROXY = "   ";
      expect(await getTelegramProxyAgent()).toBeUndefined();
    });

    it("creates HttpsProxyAgent for http:// or https:// proxies", async () => {
      const agent = (await getTelegramProxyAgent("http://127.0.0.1:10809")) as any;
      expect(agent).toBeDefined();
      expect(agent.isHttpsProxy).toBe(true);
      expect(agent.proxyUrl).toBe("http://127.0.0.1:10809");

      const httpsAgent = (await getTelegramProxyAgent("https://proxy.example.com:8443")) as any;
      expect(httpsAgent).toBeDefined();
      expect(httpsAgent.isHttpsProxy).toBe(true);
      expect(httpsAgent.proxyUrl).toBe("https://proxy.example.com:8443");
    });

    it("creates SocksProxyAgent for socks5:// and socks:// proxies", async () => {
      const agent = (await getTelegramProxyAgent("socks5://127.0.0.1:10808")) as any;
      expect(agent).toBeDefined();
      expect(agent.isSocksProxy).toBe(true);
      expect(agent.proxyUrl).toBe("socks5://127.0.0.1:10808");

      const socksAgent = (await getTelegramProxyAgent("socks://localhost:9050")) as any;
      expect(socksAgent).toBeDefined();
      expect(socksAgent.isSocksProxy).toBe(true);
      expect(socksAgent.proxyUrl).toBe("socks://localhost:9050");
    });

    it("handles host:port without scheme by defaulting to http://", async () => {
      const agent = (await getTelegramProxyAgent("127.0.0.1:8080")) as any;
      expect(agent).toBeDefined();
      expect(agent.isHttpsProxy).toBe(true);
      expect(agent.proxyUrl).toBe("http://127.0.0.1:8080");
    });

    it("reads from TELEGRAM_PROXY environment variable when no argument is passed", async () => {
      process.env.TELEGRAM_PROXY = "socks5://127.0.0.1:10808";
      const agent = (await getTelegramProxyAgent()) as any;
      expect(agent).toBeDefined();
      expect(agent.isSocksProxy).toBe(true);
      expect(agent.proxyUrl).toBe("socks5://127.0.0.1:10808");
    });

    it("falls back to TELEGRAM_PROXY_URL if TELEGRAM_PROXY is not set", async () => {
      process.env.TELEGRAM_PROXY_URL = "http://127.0.0.1:8888";
      const agent = (await getTelegramProxyAgent()) as any;
      expect(agent).toBeDefined();
      expect(agent.isHttpsProxy).toBe(true);
      expect(agent.proxyUrl).toBe("http://127.0.0.1:8888");
    });
  });

  describe("TelegramOTPService", () => {
    it("throws error if TELEGRAM_BOT_TOKEN is missing", () => {
      delete process.env.TELEGRAM_BOT_TOKEN;
      expect(() => new TelegramOTPService()).toThrow(
        "TELEGRAM_BOT_TOKEN environment variable is required"
      );
    });

    it("instantiates successfully with botToken in config or env", () => {
      const service = new TelegramOTPService({ botToken: "test_token_123" });
      expect(service).toBeDefined();
    });

    it("returns failure if telegramId is empty", async () => {
      const service = new TelegramOTPService({ botToken: "test_token_123" });
      const res = await service.sendOtp("", 123456);
      expect(res.success).toBe(false);
      expect(res.message).toContain("missing");
    });

    it("uses direct fetch when no proxy is configured", async () => {
      const service = new TelegramOTPService({ botToken: "test_token_123" });
      const fetchSpy = jest.spyOn(global, "fetch").mockResolvedValueOnce({
        json: async () => ({ ok: true, result: { message_id: 1 } }),
      } as any);

      const res = await service.sendOtp("12345678", 654321);
      expect(fetchSpy).toHaveBeenCalledWith(
        "https://api.telegram.org/bottest_token_123/sendMessage",
        expect.objectContaining({
          method: "POST",
        })
      );
      expect(res.success).toBe(true);
      fetchSpy.mockRestore();
    });
  });
});
