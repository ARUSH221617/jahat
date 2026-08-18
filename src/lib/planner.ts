import { runBlogTask } from "@/lib/ai/task-router";
import { runSeoAuditLoop } from "@/lib/agents/seo-agent";
import { runContentVisualEnhancer } from "@/lib/agents/content-visual-agent";
import { publishToCms } from "@/lib/cms/publisher";
import { db } from "@/lib/db";
import { parseEditorialPlan } from "@/lib/planner-parser";
import { getSetting } from "@/lib/settings";
import { DEFAULT_AI_LANGUAGE, getLanguageByCode } from "@/lib/languages";

/**
 * Helper to fetch configured AI Output Language and build formatting directive
 */
export async function getAiOutputLanguageInfo() {
  const langCode = await getSetting("aiOutputLanguage");
  const langItem = getLanguageByCode(langCode || DEFAULT_AI_LANGUAGE);
  const isRtl = ["fa", "ar", "ku", "ur", "he"].includes(langItem.code);

  return {
    langCode: langItem.code,
    langName: langItem.name,
    nativeName: langItem.nativeName,
    isRtl,
    direction: isRtl ? "RTL" : "LTR",
    instruction: `\n\n**CRITICAL LANGUAGE REQUIREMENT:** Write ALL content, headings, titles, descriptions, analysis, and text exclusively in ${langItem.name} (${langItem.nativeName}). The text direction is ${isRtl ? "RTL" : "LTR"}. Do NOT output or mix other languages unless for universal technical terms or programming keywords.`,
  };
}

/**
 * Helper to get custom system prompt from PromptPreset table or fallback to default
 */
async function getPresetPrompt(patternName: string, fallbackPrompt: string): Promise<string> {
  try {
    const preset = await db.promptPreset.findUnique({
      where: { pattern: patternName },
    });
    return preset?.systemPrompt?.trim() || fallbackPrompt;
  } catch (e) {
    return fallbackPrompt;
  }
}

/**
 * Helper to compile prompt with {{variable}} placeholders
 */
export function compileTemplate(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    result = result.replace(regex, () => value ?? "");
  }
  return result;
}

export async function generateWeeklyEditorialPlan(): Promise<number> {
  const langInfo = await getAiOutputLanguageInfo();

  const defaultPlannerPrompt = `Act as an expert content strategist. Generate a 7-day editorial calendar with 1 blog post per day for the coming week.
For each post provide:
- title
- topic (a brief description of what it covers)
- primaryKeyword (the main SEO keyword)

Output strictly as a JSON array of objects with these keys: title, topic, primaryKeyword.`;

  const preset = await getPresetPrompt("Planner-Editorial", defaultPlannerPrompt);
  const isPersian = langInfo.langCode === "fa";
  const prompt =
    compileTemplate(preset, {
      days_count: "7",
      platform_focus: isPersian
        ? "آموزش و توسعه مهارت‌های فردی و تخصصی"
        : `Education and professional skills development in ${langInfo.langName}`,
      target_audience: isPersian
        ? "دانش‌پذیران، دانش‌آموزان و والدین"
        : `Students, learners, and professionals seeking ${langInfo.langName} educational content`,
      output_language: langInfo.langName,
      output_language_native: langInfo.nativeName,
      output_language_code: langInfo.langCode,
    }) + langInfo.instruction;

  const result = await runBlogTask("agentic_planner", prompt);
  if (!result) throw new Error("مدل تحقیق، برنامه خالی برگرداند.");

  const plan = parseEditorialPlan(result).slice(0, 7);
  const today = new Date();

  await db.$transaction(
    plan.map((item, index) => {
      const scheduledFor = new Date(today);
      scheduledFor.setDate(today.getDate() + index + 1);
      scheduledFor.setHours(9, 0, 0, 0);

      return db.scheduledPost.create({
        data: {
          ...item,
          scheduledFor,
          status: "PENDING",
        },
      });
    })
  );

  return plan.length;
}

export async function rebuildScheduledPost(
  postId: string,
  userPrompt = ""
) {
  const post = await db.scheduledPost.findUnique({ where: { id: postId } });
  if (!post) throw new Error("پست برنامه‌ریزی‌شده پیدا نشد.");
  if (post.status === "PUBLISHED") {
    throw new Error("پست منتشرشده قابل بازتولید نیست.");
  }
  if (post.status === "GENERATING") {
    throw new Error("عملیات دیگری روی این پست در حال اجرا است.");
  }

  const claim = await db.scheduledPost.updateMany({
    where: { id: postId, status: { in: ["PENDING", "FAILED", "WAITING_APPROVAL"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) {
    throw new Error("این پست برای بازتولید در دسترس نیست.");
  }

  try {
    const langInfo = await getAiOutputLanguageInfo();

    const defaultRebuildPrompt = `Rebuild and improve this editorial plan item for an educational blog.

Current title: {{title}}
Current topic: {{topic}}
Current primary keyword: {{primary_keyword}}
Admin Instructions: {{admin_instructions}}

Return exactly one JSON object with these keys: title, topic, primaryKeyword.`;

    const preset = await getPresetPrompt("Planner-Rebuild", defaultRebuildPrompt);
    const prompt =
      compileTemplate(preset, {
        title: post.title,
        topic: post.topic,
        primary_keyword: post.primaryKeyword,
        admin_instructions: userPrompt.trim() ? userPrompt.trim() : "بهینه‌سازی جذابیت و سئو",
        output_language: langInfo.langName,
        output_language_native: langInfo.nativeName,
        output_language_code: langInfo.langCode,
      }) + langInfo.instruction;

    const result = await runBlogTask("agentic_planner", prompt);
    if (!result) throw new Error("مدل تحقیق نتیجه‌ای برنگرداند.");

    const [rebuilt] = parseEditorialPlan(result);
    return db.scheduledPost.update({
      where: { id: postId },
      data: {
        ...rebuilt,
        status: "PENDING",
      },
    });
  } catch (error) {
    await db.scheduledPost.update({
      where: { id: postId },
      data: { status: "FAILED" },
    });
    throw error;
  }
}

export async function publishScheduledPost(postId: string) {
  const post = await db.scheduledPost.findUnique({ where: { id: postId } });
  if (!post) throw new Error("پست برنامه‌ریزی‌شده پیدا نشد.");
  if (post.status === "PUBLISHED") {
    throw new Error("این پست قبلاً منتشر شده است.");
  }
  if (post.status === "GENERATING") {
    throw new Error("این پست هم‌اکنون در حال تولید است.");
  }

  const claim = await db.scheduledPost.updateMany({
    where: { id: postId, status: { in: ["PENDING", "FAILED", "WAITING_APPROVAL"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) {
    throw new Error("این پست برای انتشار در دسترس نیست.");
  }

  try {
    const langInfo = await getAiOutputLanguageInfo();

    // 1. Fetch Outline Preset & Generate Outline
    const defaultOutlinePrompt = `Create a structured, engaging outline for blog topic: {{topic}}
Primary Keyword: {{primary_keyword}}`;
    const outlinePreset = await getPresetPrompt("Outline-Generator", defaultOutlinePrompt);
    const isPersian = langInfo.langCode === "fa";
    const outlinePrompt =
      compileTemplate(outlinePreset, {
        topic: post.topic,
        primary_keyword: post.primaryKeyword,
        target_audience: isPersian
          ? "دانش‌آموزان و فراگیران"
          : `Students, learners, and readers interested in ${langInfo.langName} educational content`,
        brand_voice: isPersian
          ? "حرفه‌ای، آموزشی، صمیمی و انگیزشی"
          : "Professional, educational, engaging, and motivating",
        output_language: langInfo.langName,
        output_language_native: langInfo.nativeName,
        output_language_code: langInfo.langCode,
      }) + langInfo.instruction;

    const outline = await runBlogTask("lightweight_outline", outlinePrompt);
    if (!outline) throw new Error("تولید ساختار مقاله ناموفق بود.");

    // 2. Fetch Brand Memory Context (RAG)
    let brandContext = "";
    try {
      const memories = await db.brandMemory.findMany({
        take: 3,
        orderBy: { updatedAt: "desc" },
      });
      brandContext = memories.map((m) => `[${m.title}]: ${m.content}`).join("\n");
    } catch (e) {}

    // 3. Fetch Content Expansion Preset & Generate Draft
    const defaultExpansionPrompt = `You are an elite technical educator, instructional designer, and copywriter for Jahat.
Write an in-depth, authoritative, and engaging long-form article based on this outline:
{{outline}}

Topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Secondary Keywords: {{secondary_keywords}}
Brand Voice: {{brand_voice}}
Brand Memory Context: {{brand_memory_context}}

CRITICAL MDX WIDGET & SYNTAX RULES:
1. Mermaid Diagrams: ALWAYS enclose diagrams in triple backticks with 'mermaid' tag (\`\`\`mermaid ... \`\`\`). NEVER output bare 'mermaid'.
   - Use 'graph TD' / 'flowchart TD' for workflows, conversion funnels, and step-by-step journeys.
   - SUBGRAPH SYNTAX RULE: Subgraphs MUST have an alphanumeric ID followed by a quoted label in square brackets: \`subgraph step1 ["Label Text"]\` ... \`end\`. NEVER use spaces or raw non-ASCII text directly after \`subgraph\` without ID and quotes.
   - NO ASCII/TEXT ARROW FLOWS: NEVER use raw text arrows or code blocks with arrows (e.g. \`[Step 1] \\n ↓ \\n [Step 2]\` or \`->\`). Any sequence, funnel, or step-by-step path MUST be formatted as a valid Mermaid flowchart.
2. KaTeX Math: ALWAYS enclose equations in triple backticks with 'math' tag (\`\`\`math ... \`\`\`) or inline $...$. NEVER output bare 'math'.
3. Admonition Callouts: Use :::tip[Title], :::note[Title], :::info[Title], :::warning[Title], :::danger[Title] with exact opening ':::type[Title]' and closing ':::' on single lines.
4. GFM Markdown Tables: For all tables and comparisons, strictly use standard markdown pipes (| Col 1 | Col 2 |). NEVER use ASCII border boxes (┌, ─, │, └).
5. Checklists: Use interactive task lists (- [ ] item or - [x] completed).
6. NO BACKSLASH ESCAPING: Do NOT backslash-escape brackets (\\[, \\]), colons (\\:::), underscores (\\_), or equals (\\=). Write natural markdown.

Ensure fluent, natural prose in the requested language with proper text alignment while keeping diagrams, math, and code blocks strictly LTR.`;
    const expansionPreset = await getPresetPrompt("Content-Expansion", defaultExpansionPrompt);
    const expansionPrompt =
      compileTemplate(expansionPreset, {
        outline,
        topic: post.topic,
        primary_keyword: post.primaryKeyword,
        secondary_keywords: `${post.primaryKeyword}, guide ${post.primaryKeyword}`,
        brand_voice: isPersian
          ? "آموزشی، جذاب، شیوا و عمیق"
          : "Educational, engaging, eloquent, and comprehensive",
        brand_memory_context: brandContext || (isPersian ? "لحن آموزشی استاندارد جهت" : "Jahat standard educational tone"),
        output_language: langInfo.langName,
        output_language_native: langInfo.nativeName,
        output_language_code: langInfo.langCode,
      }) + langInfo.instruction;

    let draftContent = await runBlogTask("content_expansion", expansionPrompt);
    if (!draftContent) throw new Error("تولید محتوای مقاله ناموفق بود.");

    // 4. Auto-Mention & Internal Linker Agent
    try {
      const courses = await db.course.findMany({
        select: { id: true, title: true, slug: true, shortDescription: true },
        take: 8,
      });

      if (courses.length > 0) {
        const defaultMentionPrompt = `Integrate relevant course recommendations and links naturally into this article if relevant.
Courses Catalog:
{{courses_catalog}}

Article Content:
{{content}}`;
        const mentionPreset = await getPresetPrompt("Auto-Mention-Linker", defaultMentionPrompt);
        const catalogStr = courses
          .map((c) => `- ${c.title} (slug: /courses/${c.slug}): ${c.shortDescription || ""}`)
          .join("\n");

        const mentionPrompt =
          compileTemplate(mentionPreset, {
            courses_catalog: catalogStr,
            content: draftContent,
            output_language: langInfo.langName,
            output_language_native: langInfo.nativeName,
            output_language_code: langInfo.langCode,
          }) + langInfo.instruction;

        const linkedContent = await runBlogTask("content_expansion", mentionPrompt);
        if (linkedContent && linkedContent.length > 100) {
          draftContent = linkedContent;
        }
      }
    } catch (mentionErr) {
      console.warn("Auto-mention step skipped or failed:", mentionErr);
    }

    // 5. SEO Audit Loop
    const seoResult = await runSeoAuditLoop(draftContent, post.primaryKeyword);
    let postContent = seoResult.refinedContent;

    // 6. Content Visual Enhancer Agent (dynamically detects sections requiring visuals and injects in-content diagrams)
    try {
      const visualResult = await runContentVisualEnhancer({
        content: postContent,
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
      });
      if (visualResult?.enhancedContent) {
        postContent = visualResult.enhancedContent;
      }
    } catch (visualErr) {
      console.warn("Content visual enhancer step skipped or failed:", visualErr);
    }

    // 7. Hero Image Generation with custom preset prompt
    const defaultImagePrompt = `Professional blog hero graphic for: {{topic}}, primary keyword: {{primary_keyword}}`;
    const imagePreset = await getPresetPrompt("Image-Gen-Prompt", defaultImagePrompt);
    const imagePrompt = compileTemplate(imagePreset, {
      topic: post.topic,
      primary_keyword: post.primaryKeyword,
    });

    const imageUrl = await runBlogTask("image_gen", imagePrompt);

    const finalContent = seoResult.jsonLd
      ? `<script type="application/ld+json">\n${seoResult.jsonLd}\n</script>\n\n${postContent}`
      : postContent;

    // Creates a pending PostAction for admin review
    await publishToCms({
      title: post.title,
      content: finalContent,
      imageUrl: imageUrl || "",
      jsonLd: seoResult.jsonLd || "",
      excerpt: seoResult.excerpt || "",
      scheduledPostId: postId,
    });

    // Update status to WAITING_APPROVAL
    await db.scheduledPost.update({
      where: { id: postId },
      data: { status: "WAITING_APPROVAL" },
    });

    return { postId, status: "WAITING_APPROVAL", seoScore: seoResult.finalScore };
  } catch (error) {
    await db.scheduledPost
      .update({
        where: { id: postId },
        data: { status: "FAILED" },
      })
      .catch((statusError) => {
        console.error("Failed to mark scheduled post as failed:", statusError);
      });

    throw error;
  }
}

export async function publishTodaysScheduledPost() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const post = await db.scheduledPost.findFirst({
    where: {
      status: { in: ["PENDING", "FAILED"] },
      scheduledFor: { gte: today, lt: tomorrow },
    },
    orderBy: { scheduledFor: "asc" },
  });

  if (!post) return null;
  return publishScheduledPost(post.id);
}
