import { NextResponse } from 'next/server';
import { runBlogTask } from '@/lib/ai/task-router';
import { runSeoAuditLoop } from '@/lib/agents/seo-agent';
import { publishToCms } from '@/lib/cms/publisher';
import { db } from '@/lib/db';

export const maxDuration = 300; // Vercel Pro Function Timeout

async function getScheduledPostForToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const post = await db.scheduledPost.findFirst({
    where: {
      status: 'PENDING',
      scheduledFor: {
        gte: today,
        lt: tomorrow,
      }
    },
    orderBy: {
      scheduledFor: 'asc'
    }
  });

  return post;
}

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const scheduledPost = await getScheduledPostForToday();
  if (!scheduledPost) return NextResponse.json({ message: 'No post scheduled for today' });

  try {
    // Step 1: Lightweight Outline (DeepSeek V4 Flash)
    const outline = await runBlogTask('lightweight_outline', `Create outline for topic: ${scheduledPost.topic}`);

    // Step 2: Deep Creative Expansion (Gemini 3.1 Pro)
    const draftContent = await runBlogTask('content_expansion', `Write long-form blog post based on outline: ${outline}`);

    if (!draftContent) {
      throw new Error("Failed to generate draft content");
    }

    // Step 3: Pre-Publication SEO Loop (Gemini 3.6 Flash Agent)
    const seoResult = await runSeoAuditLoop(draftContent, scheduledPost.primaryKeyword);

    // Step 4: Visual Image Generation (Gemini 3.1 Flash Image)
    const imageUrl = await runBlogTask('image_gen', `Professional blog hero graphic for: ${scheduledPost.topic}`);

    const finalContent = seoResult.jsonLd ?
      `<script type="application/ld+json">\n${seoResult.jsonLd}\n</script>\n\n${seoResult.refinedContent}` :
      seoResult.refinedContent;

    // Step 5: Webhook Publishing
    await publishToCms({
      title: scheduledPost.title,
      content: finalContent,
      imageUrl: imageUrl || '',
      jsonLd: seoResult.jsonLd,
    });

    // Mark as published
    await db.scheduledPost.update({
      where: { id: scheduledPost.id },
      data: { status: 'PUBLISHED' }
    });

    return NextResponse.json({ status: 'success', postId: scheduledPost.id, seoScore: seoResult.finalScore });
  } catch (error: any) {
    console.error("Error in daily publisher:", error);
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
