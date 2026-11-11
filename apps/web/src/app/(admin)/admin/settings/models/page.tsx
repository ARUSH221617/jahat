import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { ModelMatrixForm } from "./components/ModelMatrixForm";
import { ProviderConfigForm } from "./components/ProviderConfigForm";
import { Separator } from "@/components/ui/admin/separator";
import { redirect } from "next/navigation";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const defaultTasks = [
  { id: "chat", name: "دستیار چت و مکالمه عمومی (/chat)" },
  { id: "agentic_planner", name: "استراتژیست و برنامه‌ریز تقویم محتوا (Editorial Planner)" },
  { id: "search_intent", name: "تحلیل‌گر قصد جستجو و رفتار کاربر (Search Intent Analyzer)" },
  { id: "cannibalization", name: "شناسایی هم‌پوشانی و تکرار محتوا (Cannibalization Detector)" },
  { id: "web_search", name: "موتور جستجوی زنده وب (9Router Web Search)" },
  { id: "web_fetch", name: "موتور استخراج محتوای وب (9Router Web Fetch)" },
  { id: "research", name: "عامل تحقیق عمیق و جمع‌آوری مراجع (Deep Research Agent)" },
  { id: "lightweight_outline", name: "معمار سرفصل‌ها و استراکچر مقاله (Outline Architect)" },
  { id: "content_expansion", name: "نگارش عمیق محتوا با ویجت‌های MDX (Content Expansion)" },
  { id: "fact_verification", name: "راستی‌آزمایی و اعتبارسنجی گزاره‌ها (Fact Verification)" },
  { id: "entity_extraction", name: "استخراج گراف دانش و موجودیت‌ها (Entity Extraction)" },
  { id: "smart_mention", name: "ارجاع هوشمند دوره‌ها و لینک‌سازی داخلی (Smart Mention Linker)" },
  { id: "quality_evaluation", name: "ارزیابی چندبعدی کیفیت محتوا (Quality Evaluation)" },
  { id: "seo_audit", name: "ممیزی ۱۰۰ امتیازی سئو و اسکیما (SEO Audit & JSON-LD)" },
  { id: "semantic_seo", name: "ارزیابی سئوی معنایی و پوشش موضوعی (Semantic SEO)" },
  { id: "content_visual_enhancer", name: "تشخیص هوشمند بخش‌های نیازمند تصویر (Content Visual Enhancer)" },
  { id: "image_gen", name: "تولید تصویر شاخص و گرافیک وبلاگ (AI Image Generation)" },
  { id: "svg_gen", name: "تولید وکتور و نمادهای گرافیکی (SVG Generation)" },
  { id: "content_refresh", name: "پایش ماندگاری و تازه‌سازی مقالات (Decay & Refresh Detector)" },
  { id: "prompt_evaluation", name: "ارزیابی پرامپت‌ها و آزمون‌های رگرسیون (Prompt Evaluation)" },
];

export default async function ModelsPage() {
  const session = await auth();
  const role = session?.user?.role?.toUpperCase() || "";
  const canAccess =
    (await hasPermission(role, "ai.access")) ||
    (await hasPermission(role, "settings.access"));

  if (!session?.user || !canAccess) {
    redirect("/login");
  }

  const configs = await db.modelRoutingConfig.findMany();
  const providers = await db.aIProvider.findMany({
    orderBy: { createdAt: "asc" },
  });

  async function saveAllConfigs(
    newConfigs: Record<string, { primary: string; fallbacks: string[]; effort?: string; enableThinking?: boolean; capabilities?: any }>
  ) {
    "use server";

    const session = await auth();
    const role = session?.user?.role?.toUpperCase() || "";
    const canAccess =
      (await hasPermission(role, "ai.access")) ||
      (await hasPermission(role, "settings.access"));

    if (!session?.user || !canAccess) {
      throw new Error("Unauthorized: Access required");
    }

    await Promise.all(
      Object.entries(newConfigs).map(([taskId, config]) =>
        db.modelRoutingConfig.upsert({
          where: { taskName: taskId },
          update: {
            primaryModelName: config.primary || "",
            fallbackModels: config.fallbacks.filter(Boolean),
            config: JSON.stringify({
              effort: config.effort,
              enableThinking: config.enableThinking,
              capabilities: config.capabilities,
            }),
          },
          create: {
            taskName: taskId,
            primaryModelName: config.primary || "",
            fallbackModels: config.fallbacks.filter(Boolean),
            config: JSON.stringify({
              effort: config.effort,
              enableThinking: config.enableThinking,
              capabilities: config.capabilities,
            }),
          },
        })
      )
    );

    revalidatePath("/admin/settings/models");
  }

  return (
    <div className="p-6 md:p-10 space-y-10 max-w-7xl mx-auto font-sans text-right" dir="rtl">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-foreground">پیکربندی هوش مصنوعی و مدل‌ها</h1>
        <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
          تعیین مدل‌های اولیه و پشتیبان برای هر تسک سامانه، تنظیمات پارامترهای پیشرفته و مدیریت پرووایدرهای فعال (OpenAI, Gemini, OpenRouter و...).
        </p>
      </div>

      <Separator />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground">سرویس‌دهنده‌های هوش مصنوعی (AI Providers)</h2>
        <p className="text-xs text-muted-foreground">
          کلیدهای API و وضعیت فعال‌بودن هر ارائه‌دهنده را مدیریت کنید.
        </p>
        <ProviderConfigForm initialProviders={providers} />
      </section>

      <Separator />

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-foreground">ماتریس مسیریابی تسک‌ها (Task Model Matrix)</h2>
        <p className="text-xs text-muted-foreground">
          برای هر پردازش هوشمند در سامانه، مشخص کنید از چه مدلی استفاده شود و در صورت خطا به چه مدل‌هایی سوئیچ شود.
        </p>
        <ModelMatrixForm
          defaultTasks={defaultTasks}
          initialConfigs={configs}
          providers={providers}
          saveAllConfigs={saveAllConfigs}
        />
      </section>
    </div>
  );
}
