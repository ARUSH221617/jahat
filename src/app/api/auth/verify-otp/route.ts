import { NextRequest, NextResponse } from "next/server";
import { AuthService } from "@/services/AuthService";

export async function POST(request: NextRequest) {
  try {
    const { mobile, code, preVerify } = await request.json();

    if (!mobile || !code) {
      return NextResponse.json(
        { error: "شماره موبایل و کد تایید الزامی هستند" },
        { status: 400 },
      );
    }

    const result = await AuthService.verifyOtp(mobile, Number(code), preVerify);

    if (!result.success) {
      return NextResponse.json(
        { error: "تایید کد ناموفق بود" },
        { status: 400 },
      );
    }

    if (preVerify) {
      return NextResponse.json({
        success: true,
      });
    }

    // Return user data for NextAuth to handle session
    return NextResponse.json({
      success: true,
      user: result.user,
      isNewUser: result.isNewUser,
    });
  } catch (error) {
    console.error("[VERIFY_OTP]", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "خطای سرور",
      },
      { status: 400 }, // Change status to 400 to let client know verification failed
    );
  }
}
