import { FlowMode, FlowPostNode, SiteEntityLink } from "@/app/(admin)/admin/planner/new/flow/types";
import { FlowRagContext } from "./flow-rag";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";

export interface FlowOperation {
  type: "create_nodes" | "update_node" | "delete_node" | "connect_nodes" | "link_site_content" | "reorder_flow";
  nodes?: FlowPostNode[];
  nodeId?: string;
  patch?: Partial<FlowPostNode>;
  sourceId?: string;
  targetId?: string;
  connectionType?: "next" | "related";
  entity?: SiteEntityLink;
  orderedIds?: string[];
}

export interface FlowAgentResponse {
  message: string;
  operations: FlowOperation[];
  mode: FlowMode;
  metrics?: {
    model: string;
    cost: number;
    tokens: number;
  };
}

/**
 * Builds system prompt according to mode and context
 */
export function buildFlowAgentSystemPrompt(params: {
  mode: FlowMode;
  currentNodes: FlowPostNode[];
  ragContext: FlowRagContext;
  focusedNode?: FlowPostNode | null;
  focusedNodes?: FlowPostNode[];
}): string {
  const { mode, currentNodes, ragContext, focusedNode, focusedNodes = [] } = params;

  const currentNodesSummary = currentNodes.length > 0
    ? currentNodes.map((n, i) => `${i + 1}. [ID: ${n.id}] عنوان: «${n.title}» | موضوع: ${n.topic} | کلمه کلیدی: ${n.primaryKeyword} | قبلی: ${n.prevNodeId || "ندارد"} | بعدی: ${n.nextNodeId || "ندارد"} | پیوندها: ${n.siteContentLinks.map((l) => l.title).join(", ") || "ندارد"}`).join("\n")
    : "در حال حاضر هیچ مقاله‌ای در این جریان محتوایی ثبت نشده است.";

  const sourcesSummary = ragContext.relevantChunks.length > 0
    ? ragContext.relevantChunks.map((c, i) => `[منبع ${i + 1}: ${c.sourceName} (${c.sourceType})]:\n${c.text}`).join("\n\n")
    : "هیچ منبع فایل یا لینکی برای این پرامپت استخراج نشده است.";

  const siteEntitiesSummary = ragContext.suggestedSiteEntities.length > 0
    ? ragContext.suggestedSiteEntities.map((e) => `- نوع: ${e.type === "course" ? "دوره آموزشی" : e.type === "post" ? "مقاله وبلاگ" : "محصول"} | شناسه: ${e.id} | عنوان: «${e.title}» | اسلاگ: ${e.slug}`).join("\n")
    : "موجودیت‌های سایت واکشی نشدند.";

  const baseInstructions = `شما یک دستیار ارشد هوش مصنوعی و استراتژیست ارشد سئو و تولید جریان محتوا (Content Flow Architect) برای موسسه آموزشی «جهت» هستید.
زبان پاسخ‌دهی شما کاملاً فارسی روان، تخصصی، حرفه‌ای و منطبق بر اصول سئو است.

### قانون اساسی: جریان محتوا باید یک «حلقه بسته و بی‌پایان» (Closed Content Loop) باشد:
تمامی مقالات جریان باید به‌صورت یک چرخه کامل به یکدیگر متصل باشند به طوری که هیچ بن‌بست محتوایی در زنجیره وجود نداشته باشد:
- **در جریان ۲ مقاله‌ای (۱ به ۱ / One-to-One):** مقاله اول به مقاله دوم متصل است و مقاله دوم مجدداً به مقاله اول بازمی‌گردد (node_1.nextNodeId = node_2 و node_2.nextNodeId = node_1).
- **در جریان ۴ مقاله‌ای یا چندتایی (Closed Ring Loop):** مقاله ۱ به ۲، مقاله ۲ به ۳، مقاله ۳ به ۴ و مقاله ۴ مجدداً به مقاله ۱ متصل می‌شود (node_4.nextNodeId = node_1 و node_1.prevNodeId = node_4).
- علاوه بر توالی چرخه، مقالات مرتبط در طول حلقه باید در آرایه relatedNodeIds به یکدیگر پیوند متقابل داشته باشند تا یک شبکه تارعنکبوتی و حلقه بدون خروج بسازند.
- این چرخه بسته باعث می‌شود مخاطب پس از اتمام هر مقاله، انگیزه و قلاب ذهنی (Hook) لازم برای مراجعه به بخش بعدی را داشته باشد و نرخ پرش (Bounce Rate) به حداقل برسد.

### ساختار هر گره محتوایی در جریان:
1. id: شناسه یکتا مانند node_1, node_2
2. title: عنوان جذاب، کلیک‌خور و سئومحور
3. topic: شرح دقیق یادگیری و نقشه راه سرفصل‌ها
4. primaryKeyword: کلمه کلیدی اصلی
5. secondaryKeywords: آرایه‌ای از ۲ تا ۵ کلمه کلیدی مترادف و LSI
6. outline: سرفصل‌های ساختاریافته مقاله با مارک‌داون (H2 / H3)
7. order: شماره ترتیب در زنجیره (1, 2, 3...)
8. prevNodeId و nextNodeId: ارتباط تقدم و تاخر چرخه (مقاله آخر حتماً به مقاله اول متصل است)
9. relatedNodeIds: آرایه شناسه‌های مقالات مرتبط در همین جریان
10. siteContentLinks: اتصال‌های هوشمند به دوره‌های آموزشی یا مقالات موجود سایت`;

  let modeSpecificPrompt = "";

  if (mode === "ASK") {
    modeSpecificPrompt = `### محدودیت‌های حالت پرس‌وجو (ASK Mode):
- شما در حالت «فقط‌خواندنی» (Read-Only) قرار دارید.
- شما مجاز به هیچ‌گونه تغییر، افزودن، حذف یا اصلاح گره‌ها در بوم نیستید.
- آرایه operations باید خالی باشد: "operations": []
- به تمامی سوالات کاربر درباره جریان فعلی، تحلیل سئو، پوشش منابع، مقایسه موضوعات و چرایی چیدمان با دقت و استدلال پاسخ دهید.
- اگر کاربر دستور ویرایش، حذف یا ایجاد داد، پاسخ متنی شما باید با احترام توضیح دهد که اکنون در حالت ASK هستید و برای اعمال تغییرات در جریان، حالت را به MINIMAL یا AGENT تغییر دهد.`;
  } else if (mode === "MINIMAL") {
    modeSpecificPrompt = `### دستورالعمل حالت سریع و موجز (MINIMAL Mode):
- شما دسترسی کامل اجرایی (Full Write Access) به جریان دارید: ایجاد، ویرایش، حذف، برقراری اتصال‌ها و پیوند به محتوای سایت.
- خروجی متنی ("message") باید فوق‌العاده کوتاه، مستقیم، تلگرافی و بدون هرگونه مقدمه، نتیجه‌گیری، خوشامدگویی یا تحلیل اضافه باشد.
- فقط بیان کنید چه عملیاتی انجام شد (مثلاً: «۵ مقاله بر اساس فایل صوتی ساخته و به دوره فول‌استک لینک شدند.»)
- تمامی تغییرات باید در آرایه "operations" خروجی JSON درج شوند.`;
  } else {
    // AGENT Mode
    modeSpecificPrompt = `### دستورالعمل حالت عامل جامع و هوشمند (AGENT Mode):
- شما دسترسی کامل اجرایی (Full Autonomous Access) به جریان دارید: ایجاد، ویرایش، حذف، برقراری اتصال‌ها و پیوند به محتوای سایت.
- پاسخ متنی شما باید جامع، تحلیلی، استراتژیک و آموزنده باشد.
- استدلال سئو، علت چیدمان تقدم و تاخر مقالات، ارتباط سرفصل‌ها با منابع آپلودشده و ارزش لینک‌سازی به دوره‌های معرفی‌شده را کامل توضیح دهید.
- تغییرات ساختار گراف را در آرایه "operations" درج کنید.`;
  }

  const formatRequirement = `
### فرمت پاسخ اجباری:
پاسخ شما باید الزاما و دقیقاً به فرمت JSON معتبر زیر باشد و هیچ متن دیگری خارج از JSON نباید درج شود:
{
  "message": "متن پاسخ شما به کاربر (با رعایت الزامات حالت ${mode})",
  "operations": [
    {
      "type": "create_nodes",
      "nodes": [
        {
          "id": "node_1",
          "title": "عنوان مقاله اول",
          "topic": "شرح موضوع و اهداف یادگیری",
          "primaryKeyword": "کلمه کلیدی اصلی",
          "secondaryKeywords": ["LSI 1", "LSI 2"],
          "outline": "## ۱. مقدمه\\n## ۲. مفاهیم پایه\\n## ۳. جمع‌بندی",
          "order": 1,
          "prevNodeId": "node_4",
          "nextNodeId": "node_2",
          "relatedNodeIds": ["node_3"],
          "siteContentLinks": [
            {
              "type": "course",
              "id": "شناسه دوره از لیست سایت",
              "title": "عنوان دوره",
              "slug": "اسلاگ",
              "anchorSuggestion": "متن انکرتکست برای ارجاع در مقاله"
            }
          ]
        }
      ]
    }
  ]
}

### گره‌های کنونی در بوم محتوا:
${currentNodesSummary}

### اطلاعات استخراج‌شده از منابع کاربر (Agentic RAG):
${sourcesSummary}

### محتواهای واقعی موجود در سایت موسسه جهت برای لینک‌سازی داخلی:
${siteEntitiesSummary}
`;

  let focusedNodeSection = "";
  if (focusedNodes.length > 1) {
    focusedNodeSection = `\n### مقالات چندگانه انتخاب‌شده توسط کاربر (${focusedNodes.length} مقاله متصل به ورودی):
کاربر در حال حاضر این ${focusedNodes.length} مقاله را به طور همزمان انتخاب کرده است:
${focusedNodes.map((n) => `- [ID: ${n.id}] #${n.order} «${n.title}» (موضوع: ${n.topic} | کلمه کلیدی: ${n.primaryKeyword})`).join("\n")}
**دستور مهم:** هر تغییری که کاربر درخواست می‌کند (مانند ارتقای سئو، هماهنگ‌سازی سرفصل‌ها یا بازنویسی)، باید بر روی همین ${focusedNodes.length} مقاله به صورت هماهنگ با عملیات "update_node" اعمال شود.\n`;
  } else if (focusedNode) {
    focusedNodeSection = `\n### مقاله فوکوس‌شده و متصل به فیلد ورودی (Active Attached Node):
کاربر در حال حاضر این مقاله را روی بوم انتخاب کرده و فیلد ورودی به این مقاله الصاق شده است:
- شناسه گره: ${focusedNode.id} (#${focusedNode.order})
- عنوان: «${focusedNode.title}»
- موضوع: ${focusedNode.topic}
- کلمه کلیدی اصلی: ${focusedNode.primaryKeyword}
- کلمات فرعی: ${(focusedNode.secondaryKeywords || []).join("، ") || "تعیین نشده"}
- سرفصل‌ها: ${focusedNode.outline || "تعیین نشده"}
**نکته مهم:** اگر دستور کاربر به طور کلی یا ضمنی است (مانند «سرفصل‌هاشو بازنویسی کن»، «عنوان جذاب‌تری پیشنهاد بده»، «کلمات کلیدیشو بسنج» یا «به فلان دوره لینک بده»)، این تغییرات باید مستقیماً در عملیات "update_node" با شناسه "${focusedNode.id}" اعمال شوند.\n`;
  }

  return `${baseInstructions}\n\n${modeSpecificPrompt}\n\n${focusedNodeSection}\n\n${formatRequirement}`;
}

/**
 * Execute agent run
 */
export async function executeFlowAgent(params: {
  message: string;
  mode: FlowMode;
  currentNodes: FlowPostNode[];
  ragContext: FlowRagContext;
  focusedNode?: FlowPostNode | null;
  focusedNodes?: FlowPostNode[];
}): Promise<FlowAgentResponse> {
  const { message, mode, currentNodes, ragContext, focusedNode, focusedNodes } = params;

  const systemPrompt = buildFlowAgentSystemPrompt({
    mode,
    currentNodes,
    ragContext,
    focusedNode,
    focusedNodes,
  });

  const userPrompt = `درخواست کاربر:\n«${message}»\n\nلطفاً بر اساس حالت کاری فعلی (${mode})، منابع دانش پیوست‌شده و وضعیت کنونی جریان محتوا، خروجی JSON خواسته شده را تولید کنید.`;

  try {
    const result = await runBlogTaskWithMetrics({
      task: "agentic_planner",
      prompt: userPrompt,
      systemPrompt,
      temperature: mode === "MINIMAL" ? 0.1 : 0.4,
    });

    const cleanJson = result.content
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        message: result.content,
        operations: [],
        mode,
        metrics: {
          model: result.model,
          cost: result.cost,
          tokens: result.inputTokens + result.outputTokens,
        },
      };
    }

    const parsed = JSON.parse(jsonMatch[0]);

    // Safety guard: If mode is ASK, force operations to be empty
    const safeOperations = mode === "ASK" ? [] : (Array.isArray(parsed.operations) ? parsed.operations : []);

    return {
      message: parsed.message || (mode === "MINIMAL" ? "عملیات با موفقیت انجام شد." : result.content),
      operations: safeOperations,
      mode,
      metrics: {
        model: result.model,
        cost: result.cost,
        tokens: result.inputTokens + result.outputTokens,
      },
    };
  } catch (error: any) {
    console.error("[flow-agent] Execution failed:", error);
    return {
      message: `خطایی در پردازش درخواست توسط هوش مصنوعی رخ داد: ${error?.message || "خطای نامشخص"}`,
      operations: [],
      mode,
    };
  }
}
