"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { FlowMode, FlowPostNode, FlowSource, ScheduleFlowOptions, SiteEntityLink } from "./types";
import { ingestSourceContent } from "@/lib/ai/flow/flow-ingestion";
import { searchFlowKnowledge } from "@/lib/ai/flow/flow-rag";
import { executeFlowAgent, FlowAgentResponse } from "@/lib/ai/flow/flow-agent";
import { createGenerationRun } from "@/lib/ai/blog/orchestrator/run-manager";
import { publishScheduledPost } from "@/lib/planner";
import { revalidatePath } from "next/cache";

async function requirePermission(
  permission: "planner.flow.create" | "planner.flow.delete" | "planner.flow.execute" | "planner.flow.export" = "planner.flow.create"
) {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";
  const canAccess =
    (await hasPermission(role, permission)) ||
    (await hasPermission(role, "planner.access"));

  if (!session?.user || !canAccess) {
    throw new Error(`دسترسی غیرمجاز: برای این عملیات نیاز به مجوز «${permission}» دارید.`);
  }
  return session;
}

/**
 * 1. Ingest a user source (PDF, Audio, Video, URL, Text) into segmented knowledge
 */
export async function ingestFlowSourceAction(params: {
  sourceName: string;
  sourceType: "pdf" | "audio" | "video" | "url" | "text";
  url?: string;
  rawText?: string;
}): Promise<{ success: boolean; source?: FlowSource; message?: string }> {
  try {
    await requirePermission("planner.flow.create");
    const sourceId = `src_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const chunks = await ingestSourceContent({
      sourceId,
      sourceName: params.sourceName,
      sourceType: params.sourceType,
      url: params.url,
      rawText: params.rawText,
    });

    const fullExtracted = chunks.map((c) => c.text).join("\n\n");

    const source: FlowSource = {
      id: sourceId,
      name: params.sourceName,
      type: params.sourceType,
      url: params.url,
      extractedText: fullExtracted,
      chunkCount: chunks.length,
      status: "ready",
      createdAt: new Date().toISOString(),
    };

    return { success: true, source };
  } catch (error: any) {
    console.error("[ingestFlowSourceAction] Error:", error);
    return {
      success: false,
      message: error?.message || "خطا در استخراج و تحلیل محتوای منبع",
    };
  }
}

/**
 * 2. Send prompt to the Flow Agent with Agentic RAG
 */
export async function sendFlowAgentMessageAction(params: {
  message: string;
  mode: FlowMode;
  currentNodes: FlowPostNode[];
  sources: FlowSource[];
  focusedNodeId?: string | null;
  focusedNodeIds?: string[];
}): Promise<FlowAgentResponse> {
  await requirePermission("planner.flow.create");
  const { message, mode, currentNodes, sources, focusedNodeId, focusedNodeIds } = params;

  let focusedNodes: FlowPostNode[] = [];
  if (focusedNodeIds && focusedNodeIds.length > 0) {
    focusedNodes = currentNodes.filter((n) => focusedNodeIds.includes(n.id));
  } else if (focusedNodeId) {
    const single = currentNodes.find((n) => n.id === focusedNodeId);
    if (single) focusedNodes = [single];
  }

  const focusedNode = focusedNodes[0] || null;

  // Flatten all chunks from sources
  const allChunks = sources.flatMap((src) => {
    if (!src.extractedText) return [];
    const rawChunks = src.extractedText.split("\n\n");
    return rawChunks.map((t, idx) => ({
      id: `${src.id}_chunk_${idx}`,
      sourceId: src.id,
      sourceName: src.name,
      sourceType: src.type,
      text: t,
      chunkIndex: idx + 1,
    }));
  });

  // Perform hybrid RAG retrieval
  const ragContext = await searchFlowKnowledge({
    query: message,
    chunks: allChunks,
    maxChunks: 6,
    includeSiteContent: true,
  });

  return executeFlowAgent({
    message,
    mode,
    currentNodes,
    ragContext,
    focusedNode,
    focusedNodes,
  });
}

/**
 * 3. Fetch real published blog posts and active courses for manual/visual linking
 */
export async function getSiteEntitiesAction(): Promise<{
  success: boolean;
  entities: SiteEntityLink[];
}> {
  try {
    await requirePermission("planner.flow.create");

    const [posts, courses] = await Promise.all([
      db.post.findMany({
        where: { status: "PUBLISHED" },
        select: { id: true, title: true, slug: true },
        take: 25,
        orderBy: { publishedAt: "desc" },
      }),
      db.course.findMany({
        include: {
          product: {
            select: { id: true, title: true, slug: true },
          },
        },
        take: 20,
      }),
    ]);

    const entities: SiteEntityLink[] = [];

    posts.forEach((p) => {
      entities.push({
        type: "post",
        id: p.id,
        title: p.title,
        slug: p.slug,
        anchorSuggestion: p.title,
      });
    });

    courses.forEach((c) => {
      if (c.product) {
        entities.push({
          type: "course",
          id: c.product.id,
          title: c.product.title,
          slug: c.product.slug || c.product.id,
          anchorSuggestion: `دوره تخصصی ${c.product.title}`,
        });
      }
    });

    return { success: true, entities };
  } catch (err: any) {
    console.error("[getSiteEntitiesAction] Error:", err);
    return { success: false, entities: [] };
  }
}

/**
 * 4. Insert content flow directly into the AI Auto Blog Generation System
 */
export async function insertFlowToAutoBlogAction(params: {
  flowNodes: FlowPostNode[];
  options: ScheduleFlowOptions;
}): Promise<{
  success: boolean;
  message: string;
  createdCount: number;
  firstRunId?: string;
}> {
  try {
    await requirePermission("planner.flow.execute");
    const { flowNodes, options } = params;

    if (!flowNodes || flowNodes.length === 0) {
      return { success: false, message: "جریان محتوا فاقد مقاله است.", createdCount: 0 };
    }

    // Sort by sequence order
    const sortedNodes = [...flowNodes].sort((a, b) => a.order - b.order);

    // Calculate dates
    let baseDate = new Date(options.startDate || new Date());
    const [hours, minutes] = (options.scheduleTime || "09:00").split(":").map((v) => parseInt(v, 10) || 0);
    baseDate.setHours(hours, minutes, 0, 0);

    const intervalDays = Math.max(1, options.intervalDays || 1);
    const scheduledDates: Date[] = [];

    for (let i = 0; i < sortedNodes.length; i++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + i * intervalDays);
      scheduledDates.push(d);
    }

    const createdPostIds: string[] = [];
    const nodeMapById = new Map<string, FlowPostNode>();
    sortedNodes.forEach((n) => nodeMapById.set(n.id, n));

    for (let i = 0; i < sortedNodes.length; i++) {
      const node = sortedNodes[i];
      
      // Determine predecessor and successor with loop support
      const prevNode = node.prevNodeId
        ? nodeMapById.get(node.prevNodeId)
        : (sortedNodes.length > 1 && i === 0 ? sortedNodes[sortedNodes.length - 1] : sortedNodes[i - 1]);

      const nextNode = node.nextNodeId
        ? nodeMapById.get(node.nextNodeId)
        : (sortedNodes.length > 1 && i === sortedNodes.length - 1 ? sortedNodes[0] : sortedNodes[i + 1]);

      const isLoopEnd = nextNode && nextNode.id === sortedNodes[0]?.id && sortedNodes.length > 1;
      const isLoopStart = prevNode && prevNode.id === sortedNodes[sortedNodes.length - 1]?.id && sortedNodes.length > 1;

      // Build flow directive
      const flowDirectives = [
        `**[موقعیت در چرخه محتوایی (Closed Loop Flow)]:** این مقاله بخش ${node.order} از یک چرخه آموزشی پیوسته با مجموع ${sortedNodes.length} مقاله متصل است.`,
      ];

      if (prevNode) {
        if (isLoopStart) {
          flowDirectives.push(`- **مقاله قبلی (ورودی چرخه از پایان):** «${prevNode.title}» (موضوع: ${prevNode.topic}). این مقاله شروع حلقه است و برای خوانندگانی که از مقاله پایانی آمده‌اند نیز پیوستگی مفهومی دارد.`);
        } else {
          flowDirectives.push(`- **مقاله قبلی زنجیره:** «${prevNode.title}» (موضوع: ${prevNode.topic}). در متن به مفاهیم مطرح‌شده در این قسمت ارجاع دهید.`);
        }
      }

      if (nextNode) {
        if (isLoopEnd) {
          flowDirectives.push(`- **تکمیل چرخه محتوا (Loop Hook):** این مقاله حلقه را می‌بندد. حتماً در انتهای مقاله با یک جمع‌بندی الهام‌بخش و لینک مستقیم به مقاله اول («${nextNode.title}»)، مخاطب را به مرور مجدد و تثبیت یادگیری هدایت کنید (Closed Content Loop).`);
        } else {
          flowDirectives.push(`- **مقاله بعدی زنجیره:** «${nextNode.title}» (موضوع: ${nextNode.topic}). در انتهای مقاله با یک قلاب ذهنی (Hook) مخاطب را به مطالعه قسمت بعدی تشویق کنید.`);
        }
      }

      if (node.siteContentLinks && node.siteContentLinks.length > 0) {
        flowDirectives.push(
          `- **پیوندهای داخلی هدف:** حتماً در بخش‌های متناسب به محتواهای زیر ارجاع داده و انکرتکست‌های جذاب درج کنید: ` +
          node.siteContentLinks.map((l) => `${l.title} (${l.type === "course" ? "دوره" : "مقاله"})`).join("، ")
        );
      }

      if (options.customDirectives?.trim()) {
        flowDirectives.push(`\n**دستورات اختصاصی مدیر:**\n${options.customDirectives.trim()}`);
      }

      const combinedPrompt = flowDirectives.join("\n");

      const created = await db.scheduledPost.create({
        data: {
          title: node.title,
          topic: node.topic,
          primaryKeyword: node.primaryKeyword,
          status: i === 0 && options.startImmediately ? "GENERATING" : "PENDING",
          scheduledFor: scheduledDates[i],
          customPrompt: combinedPrompt,
          enableSearch: options.enableSearch,
        },
      });

      createdPostIds.push(created.id);
    }

    let firstRunId: string | undefined;

    // If startImmediately is requested, trigger the first post in the chain
    if (options.startImmediately && createdPostIds.length > 0) {
      const firstPost = sortedNodes[0];
      const firstPostId = createdPostIds[0];

      const run = await createGenerationRun({
        type: "MANUAL",
        triggerSource: "content_flow_generator",
        scheduledPostId: firstPostId,
        topic: firstPost.topic,
        title: firstPost.title,
        metadata: {
          flowSequence: {
            order: 1,
            total: sortedNodes.length,
            nextTitle: sortedNodes[1]?.title,
          },
          humanTouch: options.humanTouchReview,
          customOutline: firstPost.outline,
          secondaryKeywords: firstPost.secondaryKeywords,
          mandatorySiteLinks: firstPost.siteContentLinks,
        },
      });

      firstRunId = run.id;

      // Trigger workflow asynchronously
      publishScheduledPost(firstPostId, {
        runId: run.id,
        humanTouch: options.humanTouchReview,
      }).catch((err) => {
        console.error(`[insertFlowToAutoBlogAction] Workflow launch failed for post ${firstPostId}:`, err);
      });
    }

    try {
      revalidatePath("/admin/planner");
    } catch {}

    return {
      success: true,
      message: `${createdPostIds.length} مقاله با موفقیت در سیستم تولید خودکار تقویم محتوایی ذخیره شدند.` +
        (firstRunId ? " فرآیند تولید خودکار مقاله اول فوراً آغاز شد." : ""),
      createdCount: createdPostIds.length,
      firstRunId,
    };
  } catch (error: any) {
    console.error("[insertFlowToAutoBlogAction] Error:", error);
    return {
      success: false,
      message: error?.message || "خطایی در ثبت زنجیره در پایپ‌لاین تولید خودکار رخ داد.",
      createdCount: 0,
    };
  }
}
