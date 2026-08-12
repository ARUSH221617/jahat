import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { revalidatePath } from "next/cache";
import { ModelMatrixForm } from "./components/ModelMatrixForm";

const defaultTasks = [
  { id: 'agentic_planner', name: 'Topic Research & Planning' },
  { id: 'lightweight_outline', name: 'Outline & Metadata Generation' },
  { id: 'content_expansion', name: 'Deep Creative Writing' },
  { id: 'seo_audit', name: 'Pre-Publication SEO Audit' },
  { id: 'image_gen', name: 'Featured Image Generation' },
];

export default async function ModelsPage() {
  const configs = await db.modelRoutingConfig.findMany();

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

  // Calculate provider configuration status
  const providerConfig = {
    NineRouter: !!process.env.NINEROUTER_API_KEY,
    OpenAI: !!process.env.OPENAI_API_KEY,
    OpenRouter: !!process.env.OPENROUTER_API_KEY,
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
        <div>
           <h1 className="text-2xl font-bold flex items-center gap-2">
             ⚙️ Model Routing & Provider Matrix
           </h1>
           <div className="flex gap-4 mt-2 text-sm">
             <span className="flex items-center gap-1">
               <div className={`w-2 h-2 rounded-full ${providerConfig.NineRouter ? 'bg-green-500' : 'bg-red-500'}`}></div>
               9Router
             </span>
             <span className="flex items-center gap-1">
               <div className={`w-2 h-2 rounded-full ${providerConfig.OpenAI ? 'bg-green-500' : 'bg-red-500'}`}></div>
               OpenAI
             </span>
             <span className="flex items-center gap-1">
               <div className={`w-2 h-2 rounded-full ${providerConfig.OpenRouter ? 'bg-green-500' : 'bg-red-500'}`}></div>
               OpenRouter
             </span>
           </div>
        </div>
        <Button variant="outline">Test Connections</Button>
      </div>

      <ModelMatrixForm
        defaultTasks={defaultTasks}
        initialConfigs={configs}
        saveAllConfigs={saveAllConfigs}
      />
    </div>
  );
}
