import { NextRequest, NextResponse } from "next/server";
import { AuthService } from "@/services/AuthService";

export async function POST(request: NextRequest) {
  try {
    const { mobile, flow } = await request.json();

    if (!mobile) {
      return NextResponse.json(
        { error: "شماره موبایل الزامی است" },
        { status: 400 },
      );
    }

    const result = await AuthService.sendOtp(mobile, flow);

    return NextResponse.json(result);
  } catch (error) {
    console.error("[SEND_OTP]", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "خطای سرور",
      },
      { status: 500 },
    );
  }
}
