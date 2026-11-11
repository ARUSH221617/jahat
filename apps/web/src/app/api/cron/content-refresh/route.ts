import { NextResponse } from "next/server";
import { assessAndRefreshDecayingContent } from "@/lib/ai/blog/refresh/decay-detector";

export const maxDuration = 300;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const assessments = await assessAndRefreshDecayingContent();
    return NextResponse.json({
      status: "success",
      count: assessments.length,
      assessments,
    });
  } catch (error: any) {
    console.error("Error in content refresh cron:", error);
    return NextResponse.json({ status: "error", message: error.message }, { status: 500 });
  }
}

export const dynamic = "force-dynamic";
