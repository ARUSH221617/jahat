import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { ModelMatrixForm } from "./components/ModelMatrixForm";
import { ProviderConfigForm } from "./components/ProviderConfigForm";
import { Separator } from "@/components/ui/separator";
import { redirect } from "next/navigation";

const defaultTasks = [
  { id: "chat", name: "دستیار چت و مکالمه عمومی (/chat)" },
  { id: "agentic_planner", name: "تحقیق موضوعی و تقویم تولید محتوا" },
  { id: "lightweight_outline", name: "تولید سرفصل و ساختار اولیه مقاله" },
  { id: "content_expansion", name: "نگارش عمیق و خلاقانه محتوای متنی" },
  { id: "seo_audit", name: "ممیزی، آنالیز و بهینه‌سازی سئو قبل از انتشار" },
  { id: "content_visual_enhancer", name: "عامل هوشمند تشخیص بخش‌های نیازمند تصویر و تولید تصاویر درون‌متنی (Content Visual Enhancer)" },
  { id: "image_gen", name: "تولید تصویر شاخص با هوش مصنوعی" },
];

export default async function ModelsPage() {
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user || (role !== "admin" && role !== "ADMIN")) {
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
    const role = session?.user?.role;
    if (!session?.user || (role !== "admin" && role !== "ADMIN")) {
      throw new Error("Unauthorized: Admin access required");
    }

    for (const [taskId, config] of Object.entries(newConfigs)) {
      await db.modelRoutingConfig.upsert({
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
      });
    }

    revalidatePath("/admin/settings/models");
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-bold text-foreground">ماتریس و مسیریابی مدل‌های هوش مصنوعی</h1>
        <p className="text-sm text-muted-foreground mt-1">
          مدیریت ارائه‌دهندگان هوش مصنوعی (API Providers) و تخصیص مدل به هر وظیفه در سیستم
        </p>
      </div>

      <Separator />

      {/* Provider configuration */}
      <ProviderConfigForm initialProviders={providers} />

      <Separator />

      {/* Model matrix */}
      <ModelMatrixForm
        defaultTasks={defaultTasks}
        initialConfigs={configs}
        saveAllConfigs={saveAllConfigs}
      />
    </div>
  );
}
