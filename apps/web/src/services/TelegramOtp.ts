export interface TelegramOTPConfig {
  botToken?: string;
}

export interface TelegramOTPResult {
  success: boolean;
  message: string;
  response?: unknown;
}

export default class TelegramOTPService {
  private botToken: string;

  constructor(config: TelegramOTPConfig = {}) {
    const token = config.botToken || process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      throw new Error("TELEGRAM_BOT_TOKEN environment variable is required");
    }
    this.botToken = token;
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
      const response = await fetch(
        `https://api.telegram.org/bot${this.botToken}/sendMessage`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            chat_id: telegramId,
            text,
            parse_mode: "HTML",
          }),
        }
      );

      const data = (await response.json()) as { ok: boolean; description?: string };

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
