import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";
import { SearchIntentResult } from "../intent/analyzer";
import { extractKeywords } from "./topic-dataset";
import { guardAgainst404Links } from "./broken-link-guard";

export interface MentionPlacement {
  title: string;
  url: string;
  type: "course" | "product" | "post";
  anchorText: string;
  intentFitScore: number;
  relationType?: "pillar" | "sibling" | "prerequisite" | "follow_up" | "deep_dive" | "commercial";
}

export interface SmartMentionResult {
  linkedContent: string;
  placedMentions: MentionPlacement[];
  healed404LinksCount?: number;
}

export interface ScoredCandidate {
  id: string;
  title: string;
  url: string;
  type: "course" | "product" | "post";
  description: string;
  category?: string;
  relevanceScore: number;
  intentFitScore: number;
  ctr: number;
  conversionRate: number;
  finalScore: number;
  relationType: "pillar" | "sibling" | "prerequisite" | "follow_up" | "deep_dive" | "commercial";
}

/**
 * Calculates conversion-aware candidate score as per PRD §24:
 * MentionScore = 0.45(Relevance) + 0.20(IntentFit) + 0.15(CTR) + 0.15(ConversionRate) - 0.05(SpamRisk)
 */
export function calculateMentionScore(params: {
  relevance: number;
  intentFit: number;
  ctr?: number;
  conversionRate?: number;
  spamRisk?: number;
}): number {
  const rel = Math.max(0, Math.min(1, params.relevance));
  const fit = Math.max(0, Math.min(1, params.intentFit));
  const ctr = Math.max(0, Math.min(1, params.ctr || 0.05));
  const conv = Math.max(0, Math.min(1, params.conversionRate || 0.02));
  const spam = Math.max(0, Math.min(1, params.spamRisk || 0));

  const score = 0.45 * rel + 0.20 * fit + 0.15 * ctr + 0.15 * conv - 0.05 * spam;
  return Math.round(Math.max(0, Math.min(1, score)) * 1000) / 1000;
}

/**
 * Evaluates semantic relevance between candidate keywords and article content/topic
 */
function evaluateRelevance(
  candidateTokens: string[],
  articleTokens: string[],
  topicTokens: string[]
): number {
  if (candidateTokens.length === 0) return 0.2;
  const topicSet = new Set(topicTokens);
  const articleSet = new Set(articleTokens);

  let topicMatches = 0;
  let articleMatches = 0;

  for (const token of candidateTokens) {
    if (topicSet.has(token)) topicMatches += 1.0;
    else if (topicTokens.some((t) => t.includes(token) || token.includes(t))) topicMatches += 0.5;

    if (articleSet.has(token)) articleMatches += 1.0;
    else if (articleTokens.some((a) => a.includes(token) || token.includes(a))) articleMatches += 0.3;
  }

  const topicScore = Math.min(1.0, topicMatches / (Math.min(topicTokens.length, candidateTokens.length) || 1));
  const articleScore = Math.min(1.0, articleMatches / (candidateTokens.length || 1));

  return Number((topicScore * 0.65 + articleScore * 0.35).toFixed(3));
}

/**
 * Determines intent-fit score depending on search intent and user journey stage
 */
function evaluateIntentFit(
  type: "course" | "product" | "post",
  intent?: SearchIntentResult
): number {
  const primary = intent?.primaryIntent || "INFORMATIONAL";
  const stage = intent?.journeyStage || "awareness";

  if (type === "course" || type === "product") {
    if (primary === "TRANSACTIONAL" || primary === "COMMERCIAL_INVESTIGATION") return 0.95;
    if (stage === "decision") return 0.90;
    if (stage === "consideration") return 0.80;
    if (primary === "TUTORIAL") return 0.70;
    return 0.50; // awareness / general informational
  }

  // Published Blog posts
  if (primary === "INFORMATIONAL" || primary === "TUTORIAL" || primary === "DEFINITION") {
    return 0.95;
  }
  if (stage === "awareness" || stage === "consideration") {
    return 0.90;
  }
  return 0.75;
}

/**
 * Autonomous Smart Linker Agent
 * Fetches real published blogs, courses, and products from the database,
 * scores their semantic and intent fit, places contextual internal links,
 * and passes the result through the 404 Broken Link Guard.
 */
export async function placeSmartMentions(
  context: WorkflowContext,
  input: {
    content: string;
    topic: string;
    primaryKeyword?: string;
    title?: string;
    intent?: SearchIntentResult;
    language?: string;
  }
): Promise<StepResult<SmartMentionResult>> {
  await context.emitProgress(
    10,
    "بازیابی جامع کاتالوگ دوره‌ها و مقالات منتشرشده موجود در پایگاه داده..."
  );

  const articleTokens = extractKeywords(input.content.slice(0, 3000));
  const topicTokens = extractKeywords(`${input.topic} ${input.primaryKeyword || ""} ${input.title || ""}`);

  // 1. Fetch Real Existing DB Entities (Only Published Posts, Active Courses, Active Products)
  const [courses, products, publishedPosts, performanceRecords] = await Promise.all([
    db.course.findMany({
      select: {
        id: true,
        targetAudience: true,
        category: { select: { name: true, slug: true } },
        grade: { select: { name: true, slug: true } },
        product: { select: { id: true, title: true, slug: true, description: true, price: true } },
      },
      take: 20,
    }),
    db.product.findMany({
      where: { type: { not: "COURSE" } },
      select: { id: true, title: true, slug: true, description: true, price: true, type: true },
      take: 12,
    }),
    db.post.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, title: true, slug: true, excerpt: true, metaTitle: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    db.contentPerformance.findMany({
      select: { postId: true, ctr: true, conversions: true, clicks: true, pageViews: true },
      take: 50,
    }),
  ]);

  // Performance maps
  const performanceMap = new Map<string, { ctr: number; convRate: number }>();
  for (const perf of performanceRecords) {
    const views = perf.pageViews || 1;
    const clicks = perf.clicks || 0;
    const convs = perf.conversions || 0;
    performanceMap.set(perf.postId, {
      ctr: perf.ctr || clicks / views,
      convRate: convs / (clicks || 1),
    });
  }

  // 2. Assemble and Score Candidates strictly from Real Existing DB records
  const candidates: ScoredCandidate[] = [];

  // Courses
  for (const c of courses) {
    if (!c.product) continue;
    const candidateTokens = extractKeywords(
      `${c.product.title} ${c.product.description || ""} ${c.category?.name || ""} ${c.grade?.name || ""}`
    );
    const relevance = evaluateRelevance(candidateTokens, articleTokens, topicTokens);
    const intentFit = evaluateIntentFit("course", input.intent);
    const perf = performanceMap.get(c.id) || { ctr: 0.08, convRate: 0.04 };

    const finalScore = calculateMentionScore({
      relevance,
      intentFit,
      ctr: perf.ctr,
      conversionRate: perf.convRate,
      spamRisk: relevance < 0.25 ? 0.4 : 0.0,
    });

    candidates.push({
      id: c.id,
      title: c.product.title,
      url: `/courses/${encodeURIComponent(c.product.slug!)}`,
      type: "course",
      description: c.product.description || "دوره تخصصی و کاربردی در سامانه جهت",
      category: c.category?.name || "دوره‌های آموزشی",
      relevanceScore: relevance,
      intentFitScore: intentFit,
      ctr: perf.ctr,
      conversionRate: perf.convRate,
      finalScore,
      relationType: "commercial",
    });
  }

  // Products (Books, Tools, etc.)
  for (const p of products) {
    const candidateTokens = extractKeywords(`${p.title} ${p.description || ""} ${p.type}`);
    const relevance = evaluateRelevance(candidateTokens, articleTokens, topicTokens);
    const intentFit = evaluateIntentFit("product", input.intent);

    const finalScore = calculateMentionScore({
      relevance,
      intentFit,
      ctr: 0.05,
      conversionRate: 0.02,
      spamRisk: relevance < 0.2 ? 0.5 : 0.0,
    });

    candidates.push({
      id: p.id,
      title: p.title,
      url: `/products/${p.slug || p.id}`,
      type: "product",
      description: p.description || "محصول آموزشی جهت",
      relevanceScore: relevance,
      intentFitScore: intentFit,
      ctr: 0.05,
      conversionRate: 0.02,
      finalScore,
      relationType: "commercial",
    });
  }

  // Real Published Blog Posts
  for (const p of publishedPosts) {
    // Avoid self-link if title matches current topic
    if (p.title.trim().toLowerCase() === input.topic.trim().toLowerCase()) continue;
    if (input.title && p.title.trim().toLowerCase() === input.title.trim().toLowerCase()) continue;

    const candidateTokens = extractKeywords(`${p.title} ${p.excerpt || ""} ${p.metaTitle || ""}`);
    const relevance = evaluateRelevance(candidateTokens, articleTokens, topicTokens);
    const intentFit = evaluateIntentFit("post", input.intent);
    const perf = performanceMap.get(p.id) || { ctr: 0.06, convRate: 0.01 };

    const finalScore = calculateMentionScore({
      relevance,
      intentFit,
      ctr: perf.ctr,
      conversionRate: perf.convRate,
      spamRisk: relevance < 0.2 ? 0.3 : 0.0,
    });

    // Only consider posts with some basic relevance
    if (relevance >= 0.15) {
      candidates.push({
        id: p.id,
        title: p.title,
        url: `/blog/${p.slug}`,
        type: "post",
        description: p.excerpt || p.title,
        category: "مقالات وبلاگ",
        relevanceScore: relevance,
        intentFitScore: intentFit,
        ctr: perf.ctr,
        conversionRate: perf.convRate,
        finalScore,
        relationType: "sibling",
      });
    }
  }

  // Sort candidates by final score
  candidates.sort((a, b) => b.finalScore - a.finalScore);

  const topCommercial = candidates.filter((c) => c.type === "course" || c.type === "product").slice(0, 4);
  const topPublishedPosts = candidates.filter((c) => c.type === "post").slice(0, 5);

  await context.emitProgress(
    40,
    `تطبیق هوشمند ${publishedPosts.length} مقاله منتشرشده و ${courses.length} دوره فعال در پایگاه داده...`
  );

  // If no candidates exist in DB, return original content cleanly
  if (topCommercial.length === 0 && topPublishedPosts.length === 0) {
    return {
      output: { linkedContent: input.content, placedMentions: [] },
      metrics: { model: "system/no-candidates", inputTokens: 0, outputTokens: 0, cost: 0 },
    };
  }

  const commercialCatalogStr = topCommercial.length > 0
    ? topCommercial
      .map(
        (c) =>
          `- [${c.type.toUpperCase()}] "${c.title}" -> Verified DB URL: "${c.url}" (خلاصه: ${c.description.slice(0, 100)})`
      )
      .join("\n")
    : "هیچ دوره یا محصول مستقیمی موجود نیست.";

  const publishedBlogCatalogStr = topPublishedPosts.length > 0
    ? topPublishedPosts
      .map(
        (c) =>
          `- [EXISTING_BLOG_POST] "${c.title}" -> Verified DB URL: "${c.url}" (خلاصه: ${c.description.slice(0, 120)})`
      )
      .join("\n")
    : "هیچ مقاله منتشرشده مرتبطی در پایگاه داده یافت نشد.";

  const prompt = `You are a conversion-aware UX copywriter and internal linking strategist for Jahat educational institute (پلتفرم آموزشی جهت).
Your mission is to enrich this educational article by integrating highly relevant internal links to ALREADY PUBLISHED blog posts and active courses.

Search Intent: ${input.intent?.primaryIntent || "INFORMATIONAL"}
Target Topic: ${input.topic}
Primary Keyword: ${input.primaryKeyword || input.topic}

---
### Real Existing Database Entities (STRICTLY USE ONLY THESE VERIFIED URLS):

**1. Jahat Active Courses & Products:**
${commercialCatalogStr}

**2. Real Existing Published Blog Posts:**
${publishedBlogCatalogStr}

---
### ABSOLUTE RULES AGAINST 404 BROKEN LINKS & EXTERNAL LINKS:
1. **STRICT DB GROUNDING**: NEVER invent, guess, or hallucinate URLs or slugs. You MUST ONLY use the exact "Verified DB URL" paths provided in the lists above.
2. **NO EXTERNAL LINKS**: STRICTLY NEVER output or retain any external links (http://, https://, www). Any external link is forbidden.
3. **NO HYPOTHETICAL LINKS**: If no relevant existing post or course exists for a specific sentence, do NOT link it.
4. **Link Formats**:
   - **Inline Contextual Anchors**: Integrate 1 to 3 natural Persian markdown links \`[متن انکر روان و مرتبط](verified_url)\` directly inside paragraphs where contextually valuable.
   - **Rich Course Callout (Optional - Max 1)**: If a course is highly relevant, you may add:
     \`\`\`markdown
     :::tip[دوره آموزشی پیشنهادی مرتبط]
     برای یادگیری گام‌به‌گام و تسلط بر این مبحث، سرفصل‌های **[نام دوره](verified_url)** را در جهت مشاهده کنید.
     :::
     \`\`\`
   - **Related Reading Box (Optional - Max 1)**: Only if 1 or more REAL published posts exist:
     \`\`\`markdown
     :::info[مطالعه بیشتر و مباحث مرتبط]
     - [عنوان مقاله موجود](verified_url)
     :::
     \`\`\`
4. **CRITICAL INTEGRITY**:
   - Preserve ALL \`\`\`mermaid diagrams, \`\`\`math blocks ($...$), GFM tables, and code blocks COMPLETELY UNTOUCHED.
   - Do NOT backslash-escape brackets or colons.

---
### Article Content to Enrich:
${input.content}

---
### Response Format:
Respond STRICTLY with a JSON object:
{
  "placedMentions": [
    {
      "title": "Exact Title from list",
      "url": "Exact Verified URL from list",
      "type": "course" or "product" or "post",
      "anchorText": "متن انکر استفاده شده در متن",
      "intentFitScore": 0.95,
      "relationType": "commercial" or "sibling"
    }
  ],
  "linkedContent": "The full enriched markdown article content with verified links integrated."
}`;

  const result = await runBlogTaskWithMetrics({
    task: "smart_mention",
    prompt,
    runContext: { runId: context.runId, stepKey: context.stepKey },
  });

  let linkedContent = input.content;
  let placedMentions: MentionPlacement[] = [];

  try {
    const match = result.content.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (
        parsed.linkedContent &&
        typeof parsed.linkedContent === "string" &&
        parsed.linkedContent.length > 200
      ) {
        linkedContent = parsed.linkedContent;
      }
      placedMentions = Array.isArray(parsed.placedMentions) ? parsed.placedMentions : [];
    }
  } catch (e) {
    // If JSON parsing fails, retain original content
  }

  // 3. Run Broken Link & 404 Guard to strictly sanitize against any 404 links
  await context.emitProgress(80, "راستی‌آزمایی پیوندهای داخلی در برابر خطای ۴۰۴...");
  const guardResult = await guardAgainst404Links(linkedContent);
  linkedContent = guardResult.sanitizedContent;

  // Filter placed mentions to only verified valid links
  const validUrlSet = new Set(guardResult.validLinks.map((vl) => vl.url.toLowerCase()));
  placedMentions = placedMentions.filter((pm) => validUrlSet.has(pm.url.toLowerCase()));

  await context.emitProgress(
    100,
    `لینک‌سازی هوشمند تکمیل شد: ${guardResult.validLinksCount} پیوند واقعی تایید گردید (${guardResult.removed404LinksCount} لینک نامعتبر حذف شد).`
  );

  return {
    output: {
      linkedContent,
      placedMentions,
      healed404LinksCount: guardResult.removed404LinksCount,
    },
    metrics: {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
    },
  };
}
