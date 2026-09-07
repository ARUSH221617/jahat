import { runBlogTask, runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { runContentVisualEnhancer } from "@/lib/agents/content-visual-agent";
import { publishToCms } from "@/lib/cms/publisher";
import { db } from "@/lib/db";
import { parseEditorialPlan } from "@/lib/planner-parser";
import { getSetting } from "@/lib/settings";
import { DEFAULT_AI_LANGUAGE, getLanguageByCode } from "@/lib/languages";

// Blog Intelligence v2 Modules
import { createGenerationRun, completeRun, failRun, cancelRun, HumanTouchPauseSignal } from "./ai/blog/orchestrator/run-manager";
import { executeWorkflowStep } from "./ai/blog/orchestrator/idempotency";
import { analyzeSearchIntent } from "./ai/blog/intent/analyzer";
import { detectCannibalization } from "./ai/blog/cannibalization/detector";
import { conductDeepResearch } from "./ai/blog/research/agent";
import { verifyArticleFacts } from "./ai/blog/fact-check/verifier";
import { extractAndLinkEntities } from "./ai/blog/knowledge-graph/extractor";
import { placeSmartMentions } from "./ai/blog/mentions/smart-linker";
import { evaluateContentQuality } from "./ai/blog/quality/evaluator";
import { runSemanticSeoAudit } from "./ai/blog/seo/semantic-evaluator";
import { validateAndHealMdx } from "./ai/blog/mdx-validation/validator";
import { getPlannerPerformanceFeedback } from "./ai/blog/performance/feedback";
import { getEditorialDatasetExemplars } from "./ai/blog/mentions/topic-dataset";
import { executeTitleGuard, type TitleGuardStepResult } from "./ai/blog/title-guard";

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

export interface CustomPlanOptions {
  count?: number;
  startDate?: string;
  scheduleTime?: string;
  scheduleDays?: number[];
  intervalDays?: number;
  dayQuotas?: Record<string | number, number>;
  weeksCount?: number;
  timeSpreadMinutes?: number;
  topicFocus?: string;
  customPrompt?: string;
  enableSearch?: boolean;
  targetAudience?: string;
  tone?: string;
  seedKeywords?: string[];
}

export async function generateCustomEditorialPlan(options: CustomPlanOptions = {}): Promise<number> {
  const langInfo = await getAiOutputLanguageInfo();
  const performanceFeedback = await getPlannerPerformanceFeedback();
  const isPersian = langInfo.langCode === "fa";

  // 1. Parse time
  let hours = 9;
  let minutes = 0;
  if (options.scheduleTime) {
    const parts = options.scheduleTime.split(":");
    if (parts.length >= 2) {
      hours = parseInt(parts[0], 10) || 9;
      minutes = parseInt(parts[1], 10) || 0;
    }
  }

  // 2. Parse start date
  const startDate = options.startDate ? new Date(options.startDate) : new Date();
  if (isNaN(startDate.getTime())) {
    startDate.setTime(Date.now());
  }

  let baseDate = new Date(startDate);
  if (!options.startDate) {
    baseDate.setDate(baseDate.getDate() + 1);
  }
  baseDate.setHours(hours, minutes, 0, 0);

  // 3. Compute scheduled timestamps
  const scheduledDates: Date[] = [];
  const timeSpread = Math.max(5, Math.min(360, options.timeSpreadMinutes || 30));

  // Check if dayQuotas is provided and has at least one positive day
  const hasDayQuotas =
    options.dayQuotas &&
    Object.values(options.dayQuotas).some((v) => Number(v) > 0);

  if (hasDayQuotas && options.dayQuotas) {
    const weeks = Math.max(1, Math.min(12, options.weeksCount || 1));
    const totalDaysToCheck = weeks * 7;
    const checkDate = new Date(baseDate);

    for (let d = 0; d < totalDaysToCheck; d++) {
      const dow = checkDate.getDay(); // 0..6
      const quota = Number(options.dayQuotas[dow] ?? options.dayQuotas[String(dow)] ?? 0);
      if (quota > 0) {
        for (let p = 0; p < quota; p++) {
          const postDate = new Date(checkDate);
          const totalMinutes = hours * 60 + minutes + p * timeSpread;
          const postHour = Math.floor(totalMinutes / 60) % 24;
          const postMin = totalMinutes % 60;
          postDate.setHours(postHour, postMin, 0, 0);
          scheduledDates.push(postDate);
        }
      }
      checkDate.setDate(checkDate.getDate() + 1);
    }
  } else {
    const targetCount = Math.max(1, Math.min(200, Number(options.count) || 7));
    const selectedDays = options.scheduleDays && options.scheduleDays.length > 0 ? options.scheduleDays : null;
    const interval = Math.max(1, options.intervalDays || 1);

    if (selectedDays) {
      const checkDate = new Date(baseDate);
      while (scheduledDates.length < targetCount) {
        const dayOfWeek = checkDate.getDay();
        if (selectedDays.includes(dayOfWeek)) {
          scheduledDates.push(new Date(checkDate));
        }
        checkDate.setDate(checkDate.getDate() + 1);
      }
    } else {
      for (let i = 0; i < targetCount; i++) {
        const postDate = new Date(baseDate);
        postDate.setDate(baseDate.getDate() + i * interval);
        postDate.setHours(hours, minutes, 0, 0);
        scheduledDates.push(postDate);
      }
    }
  }

  const totalCount = Math.max(1, scheduledDates.length);

  // 4. Generate AI plan titles/topics (chunking into batches of 15 if needed)
  const defaultPlannerPrompt = `Act as an expert content strategist and educational blog architect.
Generate a structured editorial calendar with {{days_count}} blog posts.

Platform & Topic Focus:
{{platform_focus}}

Target Audience:
{{target_audience}}

${options.topicFocus ? `Specific Theme / Focus: ${options.topicFocus}` : ""}
${options.customPrompt ? `Admin Directives / Prompt Instructions:\n${options.customPrompt}` : ""}
${options.seedKeywords && options.seedKeywords.length > 0 ? `Seed Keywords to Cover: ${options.seedKeywords.join(", ")}` : ""}

High Performing Topic Insights from Analytics:
{{strong_topics}}

High Converting Topics:
{{conversion_topics}}

Exemplary High-CTR Educational Topic Patterns & Titles (Jahat Dataset):
{{editorial_exemplars}}

For each post provide:
- title: engaging, high-CTR, SEO-optimized title in {{output_language}}
- topic: comprehensive description of the concept and learning roadmap
- primaryKeyword: core SEO target keyword

Output strictly as a JSON array of objects with keys: title, topic, primaryKeyword.`;

  const preset = await getPresetPrompt("Planner-Editorial", defaultPlannerPrompt);

  const plan: Array<{ title: string; topic: string; primaryKeyword: string }> = [];
  const BATCH_SIZE = 15;
  const numBatches = Math.ceil(totalCount / BATCH_SIZE);

  for (let b = 0; b < numBatches; b++) {
    const currentBatchCount = Math.min(BATCH_SIZE, totalCount - plan.length);
    if (currentBatchCount <= 0) break;

    const previousTitles = plan.slice(-8).map((p) => `"${p.title}"`).join(", ");
    const avoidDuplicateClause = previousTitles
      ? `\n\n**CRITICAL: Do NOT duplicate existing titles. Already planned:** ${previousTitles}`
      : "";

    const prompt =
      compileTemplate(preset, {
        days_count: String(currentBatchCount),
        platform_focus: options.topicFocus
          ? options.topicFocus
          : isPersian
          ? "آموزش و توسعه مهارت‌های فردی و تخصصی"
          : `Education and professional skills development in ${langInfo.langName}`,
        target_audience: options.targetAudience
          ? options.targetAudience
          : isPersian
          ? "دانش‌پذیران، دانش‌آموزان و فراگیران"
          : `Students, learners, and professionals seeking ${langInfo.langName} educational content`,
        strong_topics: performanceFeedback.strongTopics.join(", "),
        conversion_topics: performanceFeedback.highConversionTopics.join(", "),
        editorial_exemplars: getEditorialDatasetExemplars({ limit: 4 }),
        output_language: langInfo.langName,
        output_language_native: langInfo.nativeName,
        output_language_code: langInfo.langCode,
      }) +
      (options.customPrompt ? `\n\n**دستورات تکمیلی مدیر برای برنامه‌ریزی:**\n${options.customPrompt}` : "") +
      avoidDuplicateClause +
      langInfo.instruction;

    const result = await runBlogTask("agentic_planner", prompt);
    if (result) {
      const batchPlan = parseEditorialPlan(result);
      if (batchPlan.length > 0) {
        plan.push(...batchPlan.slice(0, currentBatchCount));
      }
    }
  }

  // Fallback if AI produced fewer items than totalCount
  if (plan.length === 0) {
    throw new Error("مدل هوش مصنوعی، برنامه خالی برگرداند.");
  }

  while (plan.length < totalCount) {
    const baseItem = plan[plan.length % Math.max(1, plan.length)];
    plan.push({
      title: `${baseItem.title} - بخش ${plan.length + 1}`,
      topic: baseItem.topic,
      primaryKeyword: baseItem.primaryKeyword,
    });
  }

  // 5. Initial plan creation into scheduled posts
  const enableSearch = options.enableSearch !== false;
  const customPrompt = options.customPrompt?.trim() || null;

  await db.$transaction(
    scheduledDates.map((scheduledFor, index) => {
      const item = plan[index] || plan[0];
      return db.scheduledPost.create({
        data: {
          title: item.title,
          topic: item.topic,
          primaryKeyword: item.primaryKeyword,
          scheduledFor,
          status: "PENDING",
          customPrompt,
          enableSearch,
        },
      });
    })
  );

  return scheduledDates.length;
}

export async function generateWeeklyEditorialPlan(): Promise<number> {
  return generateCustomEditorialPlan({ count: 7 });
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

Exemplary High-CTR Educational Topic Patterns & Titles (Jahat Dataset):
{{editorial_exemplars}}

Return exactly one JSON object with these keys: title, topic, primaryKeyword.`;

    const preset = await getPresetPrompt("Planner-Rebuild", defaultRebuildPrompt);
    const prompt =
      compileTemplate(preset, {
        title: post.title,
        topic: post.topic,
        primary_keyword: post.primaryKeyword,
        admin_instructions: userPrompt.trim() ? userPrompt.trim() : "بهینه‌سازی جذابیت و سئو",
        editorial_exemplars: getEditorialDatasetExemplars({ limit: 3 }),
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

/**
 * End-to-End Autonomous Blog Intelligence v2 Pipeline (PRD §4)
 * Orchestrated with durability, idempotency, live event tracking, and quality gates.
 */
export async function publishScheduledPost(
  postId: string,
  options?: { runId?: string; forceRerun?: boolean; humanTouch?: boolean }
) {
  let post = await db.scheduledPost.findUnique({ where: { id: postId } });

  // If ScheduledPost record was deleted or is orphaned, recover it from GenerationRun context if runId exists
  if (!post && options?.runId) {
    const run = await db.generationRun.findUnique({ where: { id: options.runId } });
    if (run) {
      const topic = run.topic || "موضوع خودکار";
      const title = run.title || run.topic || "عنوان خودکار";
      const meta = (run.metadata as any) || {};
      const primaryKeyword = meta.primaryKeyword || topic.slice(0, 50);

      try {
        post = await db.scheduledPost.create({
          data: {
            id: postId,
            topic,
            title,
            primaryKeyword,
            scheduledFor: new Date(),
            status: "GENERATING",
          },
        });
      } catch (e) {
        // In case of concurrent creation
        post = await db.scheduledPost.findUnique({ where: { id: postId } });
      }
    }
  }

  if (!post) throw new Error("پست برنامه‌ریزی‌شده پیدا نشد.");
  if (post.status === "PUBLISHED") {
    throw new Error("این پست قبلاً منتشر شده است.");
  }

  // Atomically claim generation status
  const claim = await db.scheduledPost.updateMany({
    where: { id: postId, status: { in: ["PENDING", "FAILED", "WAITING_APPROVAL", "GENERATING"] } },
    data: { status: "GENERATING" },
  });
  if (claim.count === 0) {
    throw new Error("این پست برای انتشار در دسترس نیست.");
  }

  // 1. Create or resume GenerationRun (PRD §5, §10)
  let runId = options?.runId;
  if (!runId) {
    const run = await createGenerationRun({
      type: "SCHEDULED",
      triggerSource: "cron",
      scheduledPostId: postId,
      topic: post.topic,
      title: post.title,
      metadata: options?.humanTouch !== undefined ? { humanTouch: options.humanTouch } : undefined,
    });
    runId = run.id;
  } else if (options?.humanTouch !== undefined) {
    const existingRun = await db.generationRun.findUnique({ where: { id: runId } });
    const currentMeta = ((existingRun?.metadata as any) || {}) as Record<string, any>;
    currentMeta.humanTouch = options.humanTouch;
    await db.generationRun.update({
      where: { id: runId },
      data: { metadata: currentMeta },
    });
  }

  try {
    const langInfo = await getAiOutputLanguageInfo();
    const isPersian = langInfo.langCode === "fa";

    // Step 0: Title Collision Guard Agent Gate
    const titleGuardResult: TitleGuardStepResult = await executeWorkflowStep({
      runId,
      stepKey: "title_guard",
      input: {
        title: post.title,
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
        scheduledPostId: postId,
      },
      fn: async (context, input) => executeTitleGuard(context, input),
      forceRerun: options?.forceRerun,
    });

    if (titleGuardResult.decision === "STOP_FOR_APPROVAL") {
      // Pause pipeline and notify admin for review/approval
      await db.scheduledPost.update({
        where: { id: postId },
        data: { status: "WAITING_APPROVAL" },
      });

      await completeRun(runId, "WAITING_REVIEW", {
        title: post.title,
        conflictReason: titleGuardResult.reason,
        conflictingTitle: titleGuardResult.conflictingTitle,
        suggestedAlternativeTitle: titleGuardResult.suggestedAlternativeTitle,
        requiresTitleApproval: true,
      });

      return {
        postId,
        status: "WAITING_APPROVAL",
        runId,
        reason: titleGuardResult.reason,
        conflictingTitle: titleGuardResult.conflictingTitle,
        suggestedAlternativeTitle: titleGuardResult.suggestedAlternativeTitle,
      };
    }

    // Step 1: Search Intent Analysis (PRD §16)
    const intentResult = await executeWorkflowStep({
      runId,
      stepKey: "search_intent",
      input: { topic: post.topic, primaryKeyword: post.primaryKeyword, language: langInfo.langName },
      fn: async (context, input) => analyzeSearchIntent(context, input),
      forceRerun: options?.forceRerun,
    });

    // Step 2: Cannibalization Detection (PRD §17)
    const cannibalizationResult = await executeWorkflowStep({
      runId,
      stepKey: "cannibalization",
      input: { topic: post.topic, primaryKeyword: post.primaryKeyword },
      fn: async (context, input) => detectCannibalization(context, input),
      forceRerun: options?.forceRerun,
    });

    if (cannibalizationResult.decision === "SKIP") {
      await cancelRun(runId, `لغو به دلیل هم‌پوشانی کامل با مقاله موجود: ${cannibalizationResult.reason}`);
      await db.scheduledPost.update({
        where: { id: postId },
        data: { status: "FAILED" },
      });
      return { postId, status: "CANCELLED", reason: cannibalizationResult.reason };
    }

    // Step 3: Deep Web Research & Evidence Pack (PRD §12, §13)
    const evidencePack = await executeWorkflowStep({
      runId,
      stepKey: "research",
      input: {
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
        intent: intentResult,
        language: langInfo.langName,
        enableSearch: (post as any).enableSearch !== false,
        customPrompt: (post as any).customPrompt || undefined,
      },
      fn: async (context, input) => conductDeepResearch(context, input),
      forceRerun: options?.forceRerun,
    });

    // Step 4: Outline Architecture
    const outline = await executeWorkflowStep({
      runId,
      stepKey: "outline",
      input: { post, intentResult, evidencePack, langInfo },
      fn: async (context, { post, intentResult, evidencePack, langInfo }) => {
        // If run metadata has a customOutline from admin, use it!
        const runRec = await db.generationRun.findUnique({
          where: { id: context.runId },
          select: { metadata: true },
        });
        const customOutline = (runRec?.metadata as any)?.customOutline;
        if (customOutline && typeof customOutline === "string" && customOutline.trim()) {
          await context.emitProgress(50, "استفاده از سرفصل‌های اختصاصی واردشده توسط مدیر...");
          return {
            output: customOutline.trim(),
            metrics: {
              model: "manual_admin",
              inputTokens: 0,
              outputTokens: 0,
              cost: 0,
            },
          };
        }

        await context.emitProgress(30, "طراحی سرفصل‌های جامع و نقشه راه یادگیری مقاله...");
        const defaultOutlinePrompt = `Create a structured, engaging outline for blog topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Search Intent: ${intentResult.primaryIntent}
Recommended Angle: ${intentResult.recommendedAngle}`;

        const outlinePreset = await getPresetPrompt("Outline-Generator", defaultOutlinePrompt);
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

        const result = await runBlogTaskWithMetrics({
          task: "lightweight_outline",
          prompt: outlinePrompt,
          runContext: { runId: context.runId, stepKey: context.stepKey },
        });

        return {
          output: result.content,
          metrics: {
            model: result.model,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
            cost: result.cost,
          },
        };
      },
      forceRerun: options?.forceRerun,
    });

    // Step 5: Brand Memory Retrieval (RAG)
    const brandContext = await executeWorkflowStep({
      runId,
      stepKey: "brand_memory",
      input: {},
      fn: async (context) => {
        await context.emitProgress(50, "بازیابی اصول لحن و ارزش‌های برند جهت...");
        try {
          const memories = await db.brandMemory.findMany({
            take: 3,
            orderBy: { updatedAt: "desc" },
          });
          const text = memories.map((m) => `[${m.title}]: ${m.content}`).join("\n");
          return { output: text, metrics: { inputTokens: 0, outputTokens: 0, cost: 0 } };
        } catch (e) {
          return { output: "", metrics: { inputTokens: 0, outputTokens: 0, cost: 0 } };
        }
      },
      forceRerun: options?.forceRerun,
    });

    // Step 6: Content Expansion
    const rawDraft = await executeWorkflowStep({
      runId,
      stepKey: "content_expansion",
      input: { post, outline, brandContext, evidencePack, langInfo },
      fn: async (context, { post, outline, brandContext, evidencePack, langInfo }) => {
        await context.emitProgress(20, "نگارش متن اصلی مقاله، کدهای برنامه، دیاگرام‌ها و مثال‌ها...");

        const defaultExpansionPrompt = `You are an elite technical educator, instructional designer, and copywriter for Jahat.
Write an in-depth, authoritative, and engaging long-form article based on this outline:
{{outline}}

Topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Brand Voice: {{brand_voice}}
Brand Memory Context: {{brand_memory_context}}

Evidence Pack Grounding:
${evidencePack.keyFacts.join("\n")}

CRITICAL MDX WIDGET & SYNTAX RULES:
1. Mermaid Diagrams: ALWAYS enclose diagrams in triple backticks with 'mermaid' tag (\`\`\`mermaid ... \`\`\`).
   - SUBGRAPH SYNTAX RULE: Subgraphs MUST have an alphanumeric ID followed by a quoted label: \`subgraph step1 ["Label Text"]\` ... \`end\`.
   - NO ASCII/TEXT ARROW FLOWS: Use proper Mermaid flowchart TD.
2. KaTeX Math: Use \`\`\`math ... \`\`\` or inline $...$.
3. Admonition Callouts: Use :::tip[Title], :::note[Title], :::info[Title], :::warning[Title] on single lines.
4. GFM Markdown Tables: Use standard pipes (| Col 1 | Col 2 |).
5. Checklists: Use interactive task lists (- [ ] item).
6. NO BACKSLASH ESCAPING: Do NOT backslash-escape brackets, colons, underscores, or equals.
7. STRICT NO EXTERNAL LINKS: NEVER output any external links (http://, https://, www., or external markdown/HTML links). Only cite tools and concepts as plain text.`;

        const expansionPreset = await getPresetPrompt("Content-Expansion", defaultExpansionPrompt);
        const expansionPrompt =
          compileTemplate(expansionPreset, {
            outline,
            topic: post.topic,
            primary_keyword: post.primaryKeyword,
            brand_voice: isPersian
              ? "آموزشی، جذاب، شیوا و عمیق"
              : "Educational, engaging, eloquent, and comprehensive",
            brand_memory_context: brandContext || "لحن استاندارد آموزشی جهت",
            output_language: langInfo.langName,
            output_language_native: langInfo.nativeName,
            output_language_code: langInfo.langCode,
          }) + langInfo.instruction;

        const result = await runBlogTaskWithMetrics({
          task: "content_expansion",
          prompt: expansionPrompt,
          complexity: "HIGH",
          runContext: { runId: context.runId, stepKey: context.stepKey },
        });

        return {
          output: result.content,
          metrics: {
            model: result.model,
            inputTokens: result.inputTokens,
            outputTokens: result.outputTokens,
            cost: result.cost,
          },
        };
      },
      forceRerun: options?.forceRerun,
    });

    // Step 7: Claim Fact Verification Gate (PRD §14, §15)
    const verificationResult = await executeWorkflowStep({
      runId,
      stepKey: "fact_check",
      input: { content: rawDraft, evidencePack, topic: post.topic, language: langInfo.langName },
      fn: async (context, input) => verifyArticleFacts(context, input),
      forceRerun: options?.forceRerun,
    });

    const verifiedContent = verificationResult.healedContent || rawDraft;

    // Step 8: Entity Knowledge Graph Extraction (PRD §22, §23)
    await executeWorkflowStep({
      runId,
      stepKey: "entity_extraction",
      input: { content: verifiedContent, topic: post.topic },
      fn: async (context, input) => extractAndLinkEntities(context, input),
      forceRerun: options?.forceRerun,
    });

    // Step 9: Conversion-Aware Smart Mention & Internal Linking (PRD §24, §25)
    const smartMentionResult = await executeWorkflowStep({
      runId,
      stepKey: "smart_mention",
      input: {
        content: verifiedContent,
        topic: post.topic,
        primaryKeyword: post.primaryKeyword,
        title: post.title,
        intent: intentResult,
        language: langInfo.langName,
      },
      fn: async (context, input) => placeSmartMentions(context, input),
      forceRerun: options?.forceRerun,
    });

    let draftContent = smartMentionResult.linkedContent;

    // Step 10: Multi-Dimensional Quality Evaluation (PRD §18, §19)
    const qualityResult = await executeWorkflowStep({
      runId,
      stepKey: "quality_evaluation",
      input: { content: draftContent, topic: post.topic, primaryKeyword: post.primaryKeyword, language: langInfo.langName },
      fn: async (context, input) => evaluateContentQuality(context, input),
      forceRerun: options?.forceRerun,
    });

    draftContent = qualityResult.refinedContent || draftContent;

    // Step 11: Semantic SEO Audit Loop (PRD §20, §21)
    const seoResult = await executeWorkflowStep({
      runId,
      stepKey: "semantic_seo",
      input: { content: draftContent, primaryKeyword: post.primaryKeyword, topic: post.topic },
      fn: async (context, input) => runSemanticSeoAudit(context, input),
      forceRerun: options?.forceRerun,
    });

    let postContent = seoResult.refinedContent || draftContent;

    // Step 12: Content Visual Enhancer
    postContent = await executeWorkflowStep({
      runId,
      stepKey: "visual_enhancement",
      input: { postContent, topic: post.topic, primaryKeyword: post.primaryKeyword },
      fn: async (context, { postContent, topic, primaryKeyword }) => {
        await context.emitProgress(30, "تولید تصاویر بخش‌های مختلف مقاله...");
        try {
          const visualResult = await runContentVisualEnhancer({
            content: postContent,
            topic,
            primaryKeyword,
          });
          return {
            output: visualResult?.enhancedContent || postContent,
            metrics: { inputTokens: 0, outputTokens: 0, cost: 0 },
          };
        } catch (e) {
          return { output: postContent, metrics: { inputTokens: 0, outputTokens: 0, cost: 0 } };
        }
      },
      forceRerun: options?.forceRerun,
    });

    // Step 13: Hero Image Generation (16:9 Widescreen)
    const heroImageUrl = await executeWorkflowStep({
      runId,
      stepKey: "hero_image",
      input: { topic: post.topic, primaryKeyword: post.primaryKeyword },
      fn: async (context, { topic, primaryKeyword }) => {
        await context.emitProgress(20, "طراحی پرامپت مفهومی تصویر شاخص ۱۶:۹...");

        // 1. Use LLM to craft a realistic, cinematic, living English visual scene description
        let visualScenePrompt = "";
        try {
          const promptCraftingInstruction = `You are an award-winning editorial visual director and commercial photographer for modern educational publication (Jahat platform).
Generate a single-paragraph highly realistic, tangible, and cinematic visual scene description for a 16:9 widescreen editorial hero photo representing this topic:
Topic: "${topic}"
Primary Keyword: "${primaryKeyword}"

Aesthetic & Photographic Realism Directives:
- Realism & Vitality: Capture a living, authentic moment in the real world with real human presence, authentic expressions, natural posture, and realistic textures (paper grain, wooden desk, natural morning sunlight, soft fabric, real indoor plants, ambient cozy atmosphere).
- Photography Specs: Shot on 35mm full-frame cinema lens (e.g. Sony FX3 / Leica Q3, f/1.8 aperture), shallow depth of field with creamy natural bokeh background, warm cinematic natural lighting, soft volumetric rays, rich organic color grading.
- Mood & Tone: Inspiring, focused, vibrant, and alive — avoiding artificial plastic look, generic 3D glossy shapes, or cartoonish rendering.
- Subtle Brand Colors: Naturally balanced warm golden amber sunlight (#ffb703), deep navy accents (#023047), soft sky tones (#219ebc).
- Composition: 16:9 cinematic widescreen landscape layout with balanced negative space.
- Zero Text: Strictly NO text, no letters, no words, no titles, no labels, no typography, no watermarks.
- Output ONLY the single English visual description paragraph without intro, quotes, or conversational filler.`;

          const promptRes = await runBlogTaskWithMetrics({
            task: "content_visual_enhancer",
            prompt: promptCraftingInstruction,
            runContext: { runId: context.runId, stepKey: context.stepKey },
          });

          if (promptRes.content && promptRes.content.trim()) {
            visualScenePrompt = promptRes.content
              .replace(/^(?:Here is|Prompt:|Description:)[^\n]*\n*/gi, "")
              .replace(/["`]/g, "")
              .replace(/```[a-z]*\n?|\n?```/gi, "")
              .trim();
          }
        } catch (err) {
          console.warn("[HeroImage] LLM prompt crafting failed, using default scene:", err);
        }

        if (!visualScenePrompt) {
          visualScenePrompt = `Authentic, cinematic editorial photography of an engaged student studying in a sunlit modern aesthetic workspace. Soft morning golden hour sunlight streaming through window, wooden desk, natural depth of field with 35mm lens, warm amber #ffb703 glow, deep navy #023047 atmospheric tones, high realistic texture, 16:9 widescreen composition`;
        }

        // Clean & enforce 16:9, photographic realism, and strict no-text directives
        visualScenePrompt = visualScenePrompt
          .replace(/\b(?:with text|with title|labeled|written|typography|captioned|saying)\s*["'][^"']*["']/gi, "")
          .trim();

        const additions: string[] = [];
        if (!visualScenePrompt.toLowerCase().includes("16:9") && !visualScenePrompt.toLowerCase().includes("widescreen") && !visualScenePrompt.toLowerCase().includes("landscape")) {
          additions.push("16:9 widescreen aspect ratio, cinematic landscape composition");
        }
        if (!visualScenePrompt.toLowerCase().includes("photorealistic") && !visualScenePrompt.toLowerCase().includes("photography")) {
          additions.push("ultra-realistic authentic photography, 35mm cinema lens, natural lighting, lifelike textures");
        }
        if (!visualScenePrompt.toLowerCase().includes("no text")) {
          additions.push("strictly no text, no letters, no words, no labels, no typography, no watermark");
        }
        if (additions.length > 0) {
          visualScenePrompt += `, ${additions.join(", ")}`;
        }

        await context.emitProgress(60, "تولید تصویر شاخص ۱۶:۹ با موتور هوش مصنوعی...");

        // 2. Call image generation
        const res = await runBlogTaskWithMetrics({
          task: "image_gen",
          prompt: visualScenePrompt,
          runContext: { runId: context.runId, stepKey: context.stepKey },
        });

        return {
          output: res.content,
          metrics: {
            model: res.model,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            cost: res.cost,
          },
        };
      },
      forceRerun: options?.forceRerun,
    });

    // Step 14: MDX Safety Gate (PRD §62)
    const mdxResult = await executeWorkflowStep({
      runId,
      stepKey: "mdx_validation",
      input: { content: postContent },
      fn: async (context, input) => validateAndHealMdx(context, input),
      forceRerun: options?.forceRerun,
    });

    postContent = mdxResult.sanitizedContent;

    const finalContent = seoResult.jsonLd
      ? `<script type="application/ld+json">\n${seoResult.jsonLd}\n</script>\n\n${postContent}`
      : postContent;

    // Step 15: PostAction CMS Submission
    const postAction = await executeWorkflowStep({
      runId,
      stepKey: "post_action",
      input: { post, finalContent, heroImageUrl, seoResult, runId },
      fn: async (context, { post, finalContent, heroImageUrl, seoResult, runId }) => {
        await context.emitProgress(50, "ثبت پیش‌نویس در صف بررسی تحریریه...");
        const action = await publishToCms({
          title: post.title,
          content: finalContent,
          imageUrl: heroImageUrl || "",
          jsonLd: seoResult.jsonLd || "",
          excerpt: seoResult.excerpt || "",
          scheduledPostId: postId,
          runId,
        });

        return {
          output: action,
          metrics: { inputTokens: 0, outputTokens: 0, cost: 0 },
        };
      },
      forceRerun: options?.forceRerun,
    });

    // Mark ScheduledPost as WAITING_APPROVAL
    await db.scheduledPost.update({
      where: { id: postId },
      data: { status: "WAITING_APPROVAL" },
    });

    // Mark GenerationRun as WAITING_REVIEW (PRD §9)
    await completeRun(runId, "WAITING_REVIEW", {
      postActionId: postAction.id,
      title: post.title,
    });

    return {
      postId,
      status: "WAITING_APPROVAL",
      runId,
      qualityScore: qualityResult.overall,
      seoScore: seoResult.score,
    };
  } catch (error: any) {
    if (error instanceof HumanTouchPauseSignal || error?.name === "HumanTouchPauseSignal") {
      console.log(`[HumanTouch] Workflow paused after step ${error.stepKey} for admin review.`);
      await db.scheduledPost
        .update({
          where: { id: postId },
          data: { status: "WAITING_APPROVAL" },
        })
        .catch(() => {});

      return {
        postId,
        status: "WAITING_REVIEW",
        runId,
        currentStepKey: error.stepKey,
        waitingForStepReview: true,
      };
    }

    console.error(`[PublishScheduledPost] Error executing workflow for post ${postId}:`, error);

    await failRun(runId, error).catch(() => {});

    await db.scheduledPost
      .update({
        where: { id: postId },
        data: { status: "FAILED" },
      })
      .catch(() => {});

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
