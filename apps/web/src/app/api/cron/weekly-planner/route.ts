import { NextResponse } from 'next/server';
import { generateWeeklyEditorialPlan } from '@/lib/planner';

export const maxDuration = 300; // Vercel Pro Function Timeout

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const daysScheduled = await generateWeeklyEditorialPlan();
    return NextResponse.json({ status: 'success', daysScheduled });
  } catch (error: any) {
    console.error("Error in weekly planner:", error);
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
