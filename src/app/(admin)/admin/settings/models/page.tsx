import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { ModelMatrixForm } from "./components/ModelMatrixForm";
import { ProviderConfigForm } from "./components/ProviderConfigForm";

const defaultTasks = [
  { id: 'agentic_planner', name: 'Topic Research & Planning' },
  { id: 'lightweight_outline', name: 'Outline & Metadata Generation' },
  { id: 'content_expansion', name: 'Deep Creative Writing' },
  { id: 'seo_audit', name: 'Pre-Publication SEO Audit' },
  { id: 'image_gen', name: 'Featured Image Generation' },
];

export default async function ModelsPage() {
  const configs = await db.modelRoutingConfig.findMany();
  const providers = await db.aIProvider.findMany({
    orderBy: { createdAt: 'asc' }
  });

  async function saveAllConfigs(newConfigs: Record<string, { primary: string, fallbacks: string[] }>) {
    'use server';

    for (const [taskId, config] of Object.entries(newConfigs)) {
       await db.modelRoutingConfig.upsert({
         where: { taskName: taskId },
         update: {
           primaryModelName: config.primary || '',
           fallback1ModelName: config.fallbacks[0] || '',
           fallback2ModelName: config.fallbacks[1] || '',
         },
         create: {
           taskName: taskId,
           primaryModelName: config.primary || '',
           fallback1ModelName: config.fallbacks[0] || '',
           fallback2ModelName: config.fallbacks[1] || '',
         }
       });
    }

    revalidatePath('/admin/settings/models');
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          ⚙️ Model Routing & Provider Matrix
        </h1>
      </div>

      <ProviderConfigForm initialProviders={providers} />

      <ModelMatrixForm
        defaultTasks={defaultTasks}
        initialConfigs={configs}
        saveAllConfigs={saveAllConfigs}
      />
    </div>
  );
}
