import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";
import { SearchIntentResult } from "../intent/analyzer";
import {
  extractKeywords,
  findRelatedTopicClusters,
  getSuggestedClusterLinks,
  SuggestedClusterLink,
} from "./topic-dataset";

export interface MentionPlacement {
  title: string;
  url: string;
  type: "course" | "product" | "post" | "topic_cluster";
  anchorText: string;
  intentFitScore: number;
  relationType?: "pillar" | "sibling" | "prerequisite" | "follow_up" | "deep_dive" | "commercial";
}

export interface SmartMentionResult {
  linkedContent: string;
  placedMentions: MentionPlacement[];
}

export interface ScoredCandidate {
  id: string;
  title: string;
  url: string;
  type: "course" | "product" | "post" | "topic_cluster";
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
  type: "course" | "product" | "post" | "topic_cluster",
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

  // Blog posts & topic cluster guides
  if (primary === "INFORMATIONAL" || primary === "TUTORIAL" || primary === "DEFINITION") {
    return 0.95;
  }
  if (stage === "awareness" || stage === "consideration") {
    return 0.90;
  }
  return 0.75;
}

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
    "بازیابی جامع کاتالوگ دوره‌ها، مقالات منتشرشده و کلاسترهای موضوعی..."
  );

  const articleTokens = extractKeywords(input.content.slice(0, 3000));
  const topicTokens = extractKeywords(`${input.topic} ${input.primaryKeyword || ""} ${input.title || ""}`);

  // 1. Fetch DB Courses & Products
  const [courses, products, publishedPosts, performanceRecords] = await Promise.all([
    db.course.findMany({
      select: {
        id: true,
        targetAudience: true,
        category: { select: { name: true, slug: true } },
        grade: { select: { name: true, slug: true } },
        product: { select: { id: true, title: true, slug: true, description: true, price: true } },
      },
      take: 12,
    }),
    db.product.findMany({
      where: { type: { not: "COURSE" } },
      select: { id: true, title: true, slug: true, description: true, price: true, type: true },
      take: 8,
    }),
    db.post.findMany({
      where: { published: true },
      select: { id: true, title: true, slug: true, excerpt: true },
      orderBy: { createdAt: "desc" },
      take: 10,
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

  // 2. Fetch Topic Dataset Clusters
  const relatedClusters = findRelatedTopicClusters(input.topic, input.primaryKeyword, 5);
  const clusterLinks: SuggestedClusterLink[] = getSuggestedClusterLinks({
    topic: input.topic,
    primaryKeyword: input.primaryKeyword,
    limit: 4,
  });

  // 3. Assemble and Score Candidates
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
      url: `/courses/${c.product.slug || c.id}`,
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

  // Products (Books, etc.)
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

  // Published Posts
  for (const p of publishedPosts) {
    // Avoid self-link if title matches exactly
    if (p.title.trim().toLowerCase() === input.topic.trim().toLowerCase()) continue;

    const candidateTokens = extractKeywords(`${p.title} ${p.excerpt || ""}`);
    const relevance = evaluateRelevance(candidateTokens, articleTokens, topicTokens);
    const intentFit = evaluateIntentFit("post", input.intent);
    const perf = performanceMap.get(p.id) || { ctr: 0.06, convRate: 0.01 };

    const finalScore = calculateMentionScore({
      relevance,
      intentFit,
      ctr: perf.ctr,
      conversionRate: perf.convRate,
      spamRisk: 0.0,
    });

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

  // Topic Dataset Clusters
  for (const cl of clusterLinks) {
    const match = relatedClusters.find((rc) => rc.cluster.topicNumber === cl.topicNumber);
    const relevance = match ? match.relevanceScore : 0.6;
    const intentFit = evaluateIntentFit("topic_cluster", input.intent);

    const finalScore = calculateMentionScore({
      relevance,
      intentFit,
      ctr: 0.09,
      conversionRate: 0.03,
      spamRisk: 0.0,
    });

    candidates.push({
      id: `tc_${cl.topicNumber}`,
      title: cl.title,
      url: cl.url,
      type: "topic_cluster",
      description: `مبحث آموزشی مرتبط: ${cl.title} (${cl.categoryFa}) - عنوان پیشنهادی: ${cl.anchorText}`,
      category: cl.categoryFa,
      relevanceScore: relevance,
      intentFitScore: intentFit,
      ctr: 0.09,
      conversionRate: 0.03,
      finalScore,
      relationType: cl.relationType,
    });
  }

  // Sort candidates by final score
  candidates.sort((a, b) => b.finalScore - a.finalScore);

  // Top course/product candidates & top topic cluster/post candidates
  const topCommercial = candidates.filter((c) => c.type === "course" || c.type === "product").slice(0, 4);
  const topClusterAndPosts = candidates.filter((c) => c.type === "topic_cluster" || c.type === "post").slice(0, 5);

  await context.emitProgress(
    40,
    `رتبه‌بندی ${candidates.length} کاندیدا بر اساس شباهت معنایی، هدف جستجو (${input.intent?.primaryIntent || "INFORMATIONAL"}) و کلاسترهای پایه‌ای...`
  );

  const commercialCatalogStr = topCommercial.length > 0
    ? topCommercial
        .map(
          (c) =>
            `- [${c.type.toUpperCase()}] "${c.title}" -> Link: "${c.url}" (امتیاز تناسب: ${c.finalScore}, توضیحات: ${c.description.slice(0, 100)})`
        )
        .join("\n")
    : "هیچ دوره یا محصول مستقیمی برای این تاپیک موجود نیست.";

  const clusterCatalogStr = topClusterAndPosts.length > 0
    ? topClusterAndPosts
        .map(
          (c) =>
            `- [INTERNAL_${c.relationType.toUpperCase()}] "${c.title}" -> Link: "${c.url}" (دسته‌بندی: ${c.category || "آموزشی"}, توضیحات: ${c.description.slice(0, 120)})`
        )
        .join("\n")
    : "مباحث تکمیلی پیش‌فرض در دسترس است.";

  const prompt = `You are a conversion-aware UX copywriter and topic-cluster internal linking strategist for Jahat (پلتفرم آموزشی جهت).
Your mission is to enrich this educational article by integrating highly relevant contextual internal links, topic cluster connections, and course recommendations.

Search Intent: ${input.intent?.primaryIntent || "INFORMATIONAL"}
Journey Stage: ${input.intent?.journeyStage || "consideration"}
Target Topic: ${input.topic}
Primary Keyword: ${input.primaryKeyword || input.topic}

---
### Available Candidates (Ranked by Relevance & Conversion Score):

**1. Jahat Courses & Products (Commercial Recommendations):**
${commercialCatalogStr}

**2. Related Topic Clusters & Supplementary Articles (Topical Authority & Silo Links):**
${clusterCatalogStr}

---
### STRICT LINKING RULES:
1. **Relevance is Absolute**: Never insert a link that feels forced, disconnected, or spammy.
2. **Diverse Link Formats**:
   - **Inline Contextual Anchors**: Integrate 1 to 3 natural Persian markdown links \`[متن انکر کاملاً مفهومی و روان](url)\` directly inside paragraphs where most relevant.
   - **Rich Course Callout (Optional - Max 1)**: If a course matches the topic well, insert a neat recommendation callout:
     \`\`\`markdown
     :::tip[دوره آموزشی پیشنهادی مرتبط]
     برای یادگیری گام‌به‌گام و تسلط بر این مبحث، سرفصل‌های **[نام دوره](url)** را در جهت مشاهده کنید.
     :::
     \`\`\`
   - **Related Reading Box (Optional - Max 1)**: For supplementary cluster topics, you may insert an informative reading box:
     \`\`\`markdown
     :::info[مطالعه بیشتر و مباحث مکمل]
     - [عنوان مقاله یا مبحث اول](url)
     - [عنوان مقاله یا مبحث دوم](url)
     \`\`\`
3. **Density Constraints**:
   - Total max 1-2 course links.
   - Total max 2-3 internal topic cluster links.
   - At least 200 words spacing between callouts.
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
      "title": "عنوان دوره یا مبحث",
      "url": "/courses/example or /blog/example",
      "type": "course" or "product" or "post" or "topic_cluster",
      "anchorText": "متن انکر استفاده شده در متن",
      "intentFitScore": 0.95,
      "relationType": "commercial" or "pillar" or "sibling" or "prerequisite"
    }
  ],
  "linkedContent": "The full enriched markdown article content with all links and callouts integrated."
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
    // If JSON parsing fails, retain original content with fallback cluster box
  }

  // Fallback: If no links were placed by LLM and we have high-scoring candidates, inject a clean bottom cluster box
  if (placedMentions.length === 0 && topClusterAndPosts.length > 0) {
    const selected = topClusterAndPosts.slice(0, 2);
    const linksList = selected.map((s) => `- [${s.title}](${s.url})`).join("\n");
    const readingBox = `\n\n:::info[مطالعه بیشتر و سرفصل‌های مکمل]\n${linksList}\n:::\n`;
    linkedContent = linkedContent + readingBox;
    placedMentions = selected.map((s) => ({
      title: s.title,
      url: s.url,
      type: s.type,
      anchorText: s.title,
      intentFitScore: s.intentFitScore,
      relationType: s.relationType,
    }));
  }

  await context.emitProgress(
    100,
    `لینک‌سازی هوشمند و کلاستربندی انجام شد: ${placedMentions.length} پیوند معنایی و سرفصل مکمل درج گردید.`
  );

  return {
    output: { linkedContent, placedMentions },
    metrics: {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
    },
  };
}
