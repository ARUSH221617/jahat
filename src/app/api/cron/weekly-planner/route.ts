import { NextResponse } from 'next/server';
import { runBlogTask } from '@/lib/ai/task-router';
import { db } from '@/lib/db';

export const maxDuration = 300; // Vercel Pro Function Timeout

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const prompt = `Act as an expert content strategist. Generate a 7-day editorial calendar with 1 blog post per day for the coming week.
    For each post provide:
    - title
    - topic (a brief description of what it covers)
    - primaryKeyword (the main SEO keyword)

    Output strictly as a JSON array of objects with these keys: title, topic, primaryKeyword.`;

    const planJsonStr = await runBlogTask('agentic_planner', prompt);

    if (!planJsonStr) {
        throw new Error("Failed to generate plan");
    }

    let plan = [];
    try {
        const cleanJson = planJsonStr.replace(/```json/g, '').replace(/```/g, '').trim();
        plan = JSON.parse(cleanJson);
    } catch (e) {
        console.error("Failed to parse planner output", e, planJsonStr);
        throw new Error("Failed to parse planner output");
    }

    const today = new Date();

    for (let i = 0; i < plan.length && i < 7; i++) {
        const item = plan[i];
        const scheduledDate = new Date(today);
        scheduledDate.setDate(today.getDate() + i + 1); // Start scheduling from tomorrow
        scheduledDate.setHours(9, 0, 0, 0); // 9 AM

        await db.scheduledPost.create({
            data: {
                title: item.title,
                topic: item.topic,
                primaryKeyword: item.primaryKeyword,
                scheduledFor: scheduledDate,
                status: 'PENDING'
            }
        });
    }

    return NextResponse.json({ status: 'success', daysScheduled: plan.length });
  } catch (error: any) {
    console.error("Error in weekly planner:", error);
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
