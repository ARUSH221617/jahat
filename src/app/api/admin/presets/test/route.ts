import { NextRequest, NextResponse } from "next/server";
import { runBlogTask } from "@/lib/ai/task-router";
import { auth } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { prompt, variables } = await request.json();

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt template is required" },
        { status: 400 }
      );
    }

    // Replace all {{variable}} placeholders with provided values
    let compiledPrompt = prompt;
    if (variables && typeof variables === "object") {
      for (const [key, value] of Object.entries(variables)) {
        const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
        compiledPrompt = compiledPrompt.replace(regex, String(value || ""));
      }
    }

    const output = await runBlogTask(
      "content_expansion",
      compiledPrompt,
      "You are an expert AI writer testing prompt presets in a sandbox."
    );

    return NextResponse.json({
      compiledPrompt,
      output: output || "بدون خروجی از مدل.",
    });
  } catch (error: any) {
    console.error("Error executing preset test:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to execute prompt test" },
      { status: 500 }
    );
  }
}
