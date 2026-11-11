import { NextRequest, NextResponse } from "next/server";
import { runBlogTask } from "@/lib/ai/task-router";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { compileTemplate, getAiOutputLanguageInfo } from "@/lib/planner";

const DEFAULT_SEO_SYSTEM_PROMPT = `You are an expert SEO auditor and copywriter.
Analyze the provided blog post draft against a 100-point rubric considering search intent, keyword prominence, readability, heading structure, and meta tags.
All critiques and suggestions MUST be in {{output_language}}.
Return strictly a valid JSON object without markdown fences, with these exact keys:
{
  "score": number, // 0-100
  "critique": ["point 1", "point 2", "point 3"], // array of specific critique strings
  "jsonLd": "string containing schema.org JSON-LD Article snippet",
  "suggestions": ["actionable fix 1", "actionable fix 2"]
}`;

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (
      !session?.user?.id ||
      !["ADMIN", "admin", "WRITER", "SUPER_WRITER"].includes(
        session.user.role || ""
      )
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { content, primaryKeyword, title } = await request.json();

    if (!content || !content.trim()) {
      return NextResponse.json(
        { error: "Content is required for SEO audit" },
        { status: 400 }
      );
    }

    const keyword = primaryKeyword || title || "educational guide";

    // Read custom preset from PromptPreset table if configured
    const customPreset = await db.promptPreset.findUnique({
      where: { pattern: "SEO-Audit" },
    });

    const langInfo = await getAiOutputLanguageInfo();
    const rawSystemPrompt = customPreset?.systemPrompt || DEFAULT_SEO_SYSTEM_PROMPT;
    const systemPrompt =
      compileTemplate(rawSystemPrompt, {
        primary_keyword: keyword,
        title: title || "",
        output_language: langInfo.langName,
        output_language_native: langInfo.nativeName,
        output_language_code: langInfo.langCode,
      }) + langInfo.instruction;

    const userPrompt = `Target Primary Keyword: ${keyword}
Post Title: ${title || "Untitled"}

Draft Content:
${content}`;

    const rawResult = await runBlogTask("seo_audit", userPrompt, systemPrompt);

    if (!rawResult) {
      return NextResponse.json(
        { error: "SEO model returned empty response" },
        { status: 500 }
      );
    }

    let cleanJson = rawResult.trim();
    if (cleanJson.startsWith("```")) {
      cleanJson = cleanJson
        .replace(/^```(?:json)?\s*\n?/i, "")
        .replace(/\n?```\s*$/i, "")
        .trim();
    }
    const parsed = JSON.parse(cleanJson);

    return NextResponse.json({
      score: typeof parsed.score === "number" ? parsed.score : 85,
      critique: Array.isArray(parsed.critique)
        ? parsed.critique
        : [parsed.critique].filter(Boolean),
      jsonLd: parsed.jsonLd || "",
      suggestions: parsed.suggestions || [],
    });
  } catch (error: any) {
    console.error("Error running AI SEO audit:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error during SEO audit" },
      { status: 500 }
    );
  }
}
