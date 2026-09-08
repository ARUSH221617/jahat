import { db } from "../lib/db";
import BaleOTPService from "@/services/BaleOtp";
import MelipayamakService from "@/services/Melipayamak";
import TelegramOTPService from "@/services/TelegramOtp";
import { randomInt } from "crypto";

const OTP_EXPIRY_MINUTES = 3;
const MAX_OTP_ATTEMPTS = 3;

export class AuthService {
  /**
   * Generates a 6-digit OTP, saves/updates it in the DB, and sends it via configured OTP services (BaleOtp and/or Melipayamak).
   */
  static async sendOtp(
    mobile: string,
    flow?: "login" | "register"
  ): Promise<{ success: boolean; message: string }> {
    const user = await db.user.findUnique({ where: { mobile } });

    if (flow === "login" && !user) {
      throw new Error("کاربری با این شماره موبایل یافت نشد. لطفا ابتدا ثبت‌نام کنید.");
    }

    if (flow === "register" && user) {
      throw new Error("این شماره موبایل قبلا ثبت شده است. لطفا وارد شوید.");
    }

    const code = randomInt(100000, 1000000);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await db.otp.upsert({
      where: { mobile },
      update: {
        code,
        attempts: 0,
        expiresAt,
        createdAt: new Date(),
      },
      create: {
        mobile,
        code,
        expiresAt,
      },
    });

    // Fetch OTP settings from Database
    const dbSettings = await db.setting.findMany({
      where: {
        key: {
          in: [
            "baleOtpActive",
            "baleGatewayUsername",
            "baleGatewayPassword",
            "telegramOtpActive",
            "telegramBotToken",
            "telegramProxy",
            "melipayamakOtpActive",
            "melipayamakUsername",
            "melipayamakPassword",
            "melipayamakApiKey",
            "melipayamakCallerNumber",
            "melipayamakSmsPatternCode",
          ],
        },
      },
    });

    const settingsMap = dbSettings.reduce((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {} as Record<string, string>);

    const baleActive = settingsMap["baleOtpActive"] !== undefined ? settingsMap["baleOtpActive"] === "true" : true;
    const telegramActive = settingsMap["telegramOtpActive"] !== undefined ? settingsMap["telegramOtpActive"] === "true" : true;
    const melipayamakActive = settingsMap["melipayamakOtpActive"] === "true";

    const promises: Promise<unknown>[] = [];

    if (telegramActive && user?.telegramId) {
      const telegramOTP = new TelegramOTPService({
        botToken: settingsMap["telegramBotToken"] || process.env.TELEGRAM_BOT_TOKEN,
        proxyUrl: settingsMap["telegramProxy"] || process.env.TELEGRAM_PROXY,
      });
      promises.push(
        telegramOTP.sendOtp(user.telegramId, code).catch((err) => {
          console.error("Failed to send OTP via Telegram:", err);
          return null;
        })
      );
    }

    if (baleActive) {
      const baleOTP = new BaleOTPService({
        client_id: settingsMap["baleGatewayUsername"] || process.env.BALE_GATEWAY_USERNAME,
        client_secret: settingsMap["baleGatewayPassword"] || process.env.BALE_GATEWAY_PASSWORD,
      });
      promises.push(
        baleOTP.sendOtp(mobile, code).catch((err) => {
          console.error("Failed to send OTP via BaleOtp:", err);
          return null;
        })
      );
    }

    if (melipayamakActive) {
      const melipayamak = new MelipayamakService({
        username: settingsMap["melipayamakUsername"] || process.env.MELIPAYAMAK_USERNAME,
        password: settingsMap["melipayamakPassword"] || process.env.MELIPAYAMAK_PASSWORD,
        apiKey: settingsMap["melipayamakApiKey"] || process.env.MELIPAYAMAK_API_KEY,
        from: settingsMap["melipayamakCallerNumber"] || process.env.MELIPAYAMAK_CALLER_NUMBER,
        patternCode: settingsMap["melipayamakSmsPatternCode"] || process.env.MELIPAYAMAK_SMS_PATTERN_CODE,
      });
      promises.push(
        melipayamak.sendOtp(mobile, code).catch((err) => {
          console.error("Failed to send OTP via Melipayamak:", err);
          return null;
        })
      );
    }

    // If neither service is explicitly active, default to attempting BaleOtp as original behavior
    if (!baleActive && !melipayamakActive) {
      const baleOTP = new BaleOTPService();
      promises.push(
        baleOTP.sendOtp(mobile, code).catch((err) => {
          console.error("Failed to send OTP via default BaleOtp:", err);
          return null;
        })
      );
    }

    try {
      await Promise.all(promises);
      return { success: true, message: "OTP sent successfully." };
    } catch (error) {
      console.error("Failed to send OTP:", error);
      throw new Error("Failed to send SMS. Please try again later.");
    }
  }

  /**
   * Verifies the OTP, manages rate-limiting attempts, and handles registration/login.
   */
  static async verifyOtp(mobile: string, code: number, preVerify = false) {
    const otpRecord = await db.otp.findUnique({
      where: { mobile },
    });

    if (!otpRecord) {
      throw new Error("کد تایید یافت نشد یا منقضی شده است. لطفا دوباره تلاش کنید.");
    }

    if (new Date() > otpRecord.expiresAt) {
      await db.otp.delete({ where: { mobile } });
      throw new Error("کد تایید منقضی شده است. لطفا کد جدید درخواست کنید.");
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await db.otp.delete({ where: { mobile } });
      throw new Error(
        "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفا کد جدید درخواست کنید.",
      );
    }

    if (otpRecord.code !== code) {
      await db.otp.update({
        where: { mobile },
        data: { attempts: { increment: 1 } },
      });

      const remainingAttempts = MAX_OTP_ATTEMPTS - (otpRecord.attempts + 1);
      if (remainingAttempts <= 0) {
        await db.otp.delete({ where: { mobile } });
        throw new Error(
          "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفا کد جدید درخواست کنید.",
        );
      }
      throw new Error(
        `کد تایید نادرست است. ${remainingAttempts} تلاش دیگر باقی مانده است.`,
      );
    }

    if (preVerify) {
      return {
        success: true,
      };
    }

    await db.otp.delete({ where: { mobile } });

    let user = await db.user.findUnique({ where: { mobile } });
    let isNewUser = false;

    if (!user) {
      user = await db.user.create({
        data: {
          mobile,
          role: "USER",
        },
      });
      isNewUser = true;
    }

    return {
      success: true,
      user,
      isNewUser,
    };
  }
}
