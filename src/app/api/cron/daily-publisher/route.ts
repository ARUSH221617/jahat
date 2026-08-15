import { NextResponse } from 'next/server';
import { publishTodaysScheduledPost } from '@/lib/planner';

export const maxDuration = 300; // Vercel Pro Function Timeout

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const result = await publishTodaysScheduledPost();
    if (!result) {
      return NextResponse.json({ message: 'No post scheduled for today' });
    }

    return NextResponse.json({ status: 'success', ...result });
  } catch (error: any) {
    console.error("Error in daily publisher:", error);
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
