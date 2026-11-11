import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { auth } from '@/lib/auth';
import { contactSchema } from '@/lib/validations';
import { redis } from '@/lib/redis';

const contactMemoryLimits = new Map<string, { count: number; resetAt: number }>();

function pruneContactMemoryLimits(now: number) {
  if (contactMemoryLimits.size > 500) {
    for (const [key, entry] of contactMemoryLimits.entries()) {
      if (now > entry.resetAt) {
        contactMemoryLimits.delete(key);
      }
    }
  }
}

async function checkContactRateLimit(ip: string): Promise<boolean> {
  const key = `ratelimit:contact:ip:${ip}`;
  try {
    const current = await redis.incr(key);
    if (current === 1) {
      await redis.expire(key, 600); // 10 minutes
    }
    return current <= 5;
  } catch {
    const now = Date.now();
    pruneContactMemoryLimits(now);
    const entry = contactMemoryLimits.get(key);
    if (!entry || now > entry.resetAt) {
      contactMemoryLimits.set(key, { count: 1, resetAt: now + 600000 });
      return true;
    }
    entry.count += 1;
    return entry.count <= 5;
  }
}

export async function POST(request: NextRequest) {
  try {
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(",")[0].trim() : (request.headers.get("x-real-ip") || "127.0.0.1");

    const allowed = await checkContactRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: 'تعداد پیام‌های ارسالی بیش از حد مجاز است. لطفاً پس از ۱۰ دقیقه دوباره تلاش فرمایید.' },
        { status: 429 }
      );
    }

    const body = await request.json();

    const result = contactSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: result.error.format() },
        { status: 400 }
      );
    }

    const { name, email, phone, message, subject } = result.data;

    // Save contact message to database
    const contact = await db.contact.create({
      data: {
        name,
        email: email || null,
        phone,
        message,
        subject: subject || 'No Subject'
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: 'Contact message saved successfully',
        id: contact.id
      },
      { status: 201 }
    );

  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const session = await auth();
    const isAdmin = session?.user?.role === "admin" || session?.user?.role === "ADMIN";
    if (!session || !isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const contacts = await db.contact.findMany({
      orderBy: {
        createdAt: 'desc'
      }
    });

    return NextResponse.json(contacts);
  } catch (error) {
    console.error('Error fetching contacts:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}