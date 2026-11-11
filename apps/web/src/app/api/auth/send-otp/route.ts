import { NextRequest, NextResponse } from "next/server";
import { AuthService } from "@/services/AuthService";
import { redis } from "@/lib/redis";

// In-memory fallback if Redis is temporarily unreachable
const memoryRateLimits = new Map<string, { count: number; resetAt: number }>();

function pruneMemoryRateLimits(now: number) {
  if (memoryRateLimits.size > 500) {
    for (const [key, entry] of memoryRateLimits.entries()) {
      if (now > entry.resetAt) {
        memoryRateLimits.delete(key);
      }
    }
  }
}

function normalizeIranMobile(raw: string): string | null {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  let value = raw
    .replace(/[۰-۹٠-٩]/g, (char) => {
      const p = persian.indexOf(char);
      if (p !== -1) return String(p);
      return String(arabic.indexOf(char));
    })
    .trim()
    .replace(/[\s-]/g, "");

  if (value.startsWith("+98")) value = `0${value.slice(3)}`;
  else if (value.startsWith("0098")) value = `0${value.slice(4)}`;
  else if (value.startsWith("98") && value.length === 12) value = `0${value.slice(2)}`;
  else if (value.startsWith("9") && value.length === 10) value = `0${value}`;

  return /^09\d{9}$/.test(value) ? value : null;
}

async function checkRateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const current = await redis.incr(key);
    if (current === 1) {
      await redis.expire(key, windowSeconds);
    }
    return current <= limit;
  } catch (err) {
    // Graceful fallback to memory tracking
    const now = Date.now();
    pruneMemoryRateLimits(now);
    const entry = memoryRateLimits.get(key);
    if (!entry || now > entry.resetAt) {
      memoryRateLimits.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  }
}

export async function POST(request: NextRequest) {
  try {
    const { mobile, flow } = await request.json();

    if (!mobile || typeof mobile !== "string") {
      return NextResponse.json(
        { error: "شماره موبایل الزامی است" },
        { status: 400 },
      );
    }

    const cleanMobile = normalizeIranMobile(mobile);
    if (!cleanMobile) {
      return NextResponse.json(
        { error: "شماره موبایل نامعتبر است (مثال: ۰۹۱۲۳۴۵۶۷۸۹)" },
        { status: 400 },
      );
    }

    // Extract client IP
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : (request.headers.get("x-real-ip") || "127.0.0.1");

    // Rate limit: max 3 requests per 5 minutes (300 seconds) per IP and per mobile
    const [ipAllowed, mobileAllowed] = await Promise.all([
      checkRateLimit(`ratelimit:otp:ip:${ip}`, 3, 300),
      checkRateLimit(`ratelimit:otp:mobile:${cleanMobile}`, 3, 300),
    ]);

    if (!ipAllowed || !mobileAllowed) {
      return NextResponse.json(
        {
          error: "تعداد درخواست‌های کد تایید بیش از حد مجاز است. لطفاً ۵ دقیقه دیگر دوباره تلاش کنید.",
          retryAfterSeconds: 300,
        },
        { status: 429 },
      );
    }

    const result = await AuthService.sendOtp(cleanMobile, flow);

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
