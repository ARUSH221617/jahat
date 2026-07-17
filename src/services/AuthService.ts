import { db } from "../lib/db";
import BaleOTPService from "@/services/BaleOtp";

const OTP_EXPIRY_MINUTES = 3;
const MAX_OTP_ATTEMPTS = 3; // Rate limit threshold for entering wrong OTP

export class AuthService {
  /**
   * Generates a 6-digit OTP, saves/updates it in the DB, and sends it via BaleOtp.
   */
  static async sendOtp(
    mobile: string,
    flow?: "login" | "register"
  ): Promise<{ success: boolean; message: string }> {
    // 1. Enforce login / register existence checks if flow is provided
    const user = await db.user.findUnique({ where: { mobile } });

    if (flow === "login" && !user) {
      throw new Error("کاربری با این شماره موبایل یافت نشد. لطفا ابتدا ثبت‌نام کنید.");
    }

    if (flow === "register" && user) {
      throw new Error("این شماره موبایل قبلا ثبت شده است. لطفا وارد شوید.");
    }

    // 2. Generate a secure 6-digit random code
    const code = Math.floor(100000 + Math.random() * 900000);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // 3. Upsert (Create or update existing pending OTP for this mobile)
    await db.otp.upsert({
      where: { mobile },
      update: {
        code,
        attempts: 0, // Reset attempt counter on fresh send/resend
        expiresAt,
        createdAt: new Date(),
      },
      create: {
        mobile,
        code,
        expiresAt,
      },
    });

    // 4. Send SMS via your BaleOtp service
    try {
      const baleOTP = new BaleOTPService();
      await baleOTP.sendOtp(mobile, code);
      return { success: true, message: "OTP sent successfully." };
    } catch (error) {
      console.error("Failed to send OTP via BaleOtp:", error);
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

    // 1. Check if OTP is expired
    if (new Date() > otpRecord.expiresAt) {
      await db.otp.delete({ where: { mobile } });
      throw new Error("کد تایید منقضی شده است. لطفا کد جدید درخواست کنید.");
    }

    // 2. Check for rate limit / brute force protection
    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      await db.otp.delete({ where: { mobile } }); // Force delete to clear cache
      throw new Error(
        "تعداد تلاش‌های ناموفق بیش از حد مجاز است. لطفا کد جدید درخواست کنید.",
      );
    }

    // 3. Verify Code match
    if (otpRecord.code !== code) {
      // Increment attempts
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

    // If preVerify is true, we just confirm success but keep the OTP and don't create/retrieve the user yet.
    if (preVerify) {
      return {
        success: true,
      };
    }

    // 4. Successful Verification: Delete the OTP entry
    await db.otp.delete({ where: { mobile } });

    // 5. Create User if they don't exist (Register), otherwise retrieve (Login)
    let user = await db.user.findUnique({ where: { mobile } });
    let isNewUser = false;

    if (!user) {
      user = await db.user.create({
        data: {
          mobile,
          role: "USER", // Default role. Admin/Writer roles can be updated manually by an admin later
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
