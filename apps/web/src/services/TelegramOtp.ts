import { sendTelegramApiRequest } from "@/lib/telegram-proxy";

export interface TelegramOTPConfig {
  botToken?: string;
  proxyUrl?: string;
}

export interface TelegramOTPResult {
  success: boolean;
  message: string;
  response?: unknown;
}

export default class TelegramOTPService {
  private botToken: string;
  private proxyUrl?: string;

  constructor(config: TelegramOTPConfig = {}) {
    const token = config.botToken || process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      throw new Error("TELEGRAM_BOT_TOKEN environment variable is required");
    }
    this.botToken = token;
    this.proxyUrl = config.proxyUrl;
  }

  async sendOtp(telegramId: string, otpCode: number): Promise<TelegramOTPResult> {
    if (!this.botToken || !telegramId) {
      return {
        success: false,
        message: "Telegram bot token or user telegramId missing",
      };
    }

    const text = `🔐 کد تایید ورود شما به سامانه جهت:\n\n👉 <code>${otpCode}</code> 👈\n\n⏰ اعتبار این کد ۲ دقیقه می‌باشد. از در اختیار گذاشتن این کد به دیگران اکیداً خودداری نمایید.`;

    try {
      const data = await sendTelegramApiRequest(
        this.botToken,
        "sendMessage",
        {
          chat_id: telegramId,
          text,
          parse_mode: "HTML",
        },
        this.proxyUrl
      );

      if (data.ok) {
        return {
          success: true,
          message: "OTP sent successfully via Telegram.",
          response: data,
        };
      }

      return {
        success: false,
        message: `Telegram Error: ${data.description || "Failed to send message"}`,
      };
    } catch (err: any) {
      return {
        success: false,
        message: `Telegram network error: ${err.message}`,
      };
    }
  }
}
