import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { ModelMatrixForm } from "./components/ModelMatrixForm";
import { ProviderConfigForm } from "./components/ProviderConfigForm";
import { Separator } from "@/components/ui/separator";
import { redirect } from "next/navigation";

const defaultTasks = [
  { id: "chat", name: "Global Chat Assistant (/chat)" },
  { id: "agentic_planner", name: "Topic Research & Planning" },
  { id: "lightweight_outline", name: "Outline & Metadata Generation" },
  { id: "content_expansion", name: "Deep Creative Writing" },
  { id: "seo_audit", name: "Pre-Publication SEO Audit" },
  { id: "image_gen", name: "Featured Image Generation" },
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
        <h1 className="text-xl font-bold text-foreground">Model Routing</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage AI providers and configure model routing for each pipeline task.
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
