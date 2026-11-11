import { NextResponse } from 'next/server';
import { publishTodaysScheduledPost } from '@/lib/planner';

export const maxDuration = 300; // Vercel Pro Function Timeout

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const result = await publishTodaysScheduledPost();
    if (!result) {
      return NextResponse.json({ message: 'No post scheduled for today' });
    }

    return NextResponse.json({ ok: true, ...result });
  } catch (error: any) {
    console.error("Error in daily publisher:", error);
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
