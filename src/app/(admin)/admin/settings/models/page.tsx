import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { revalidatePath } from "next/cache";

const defaultTasks = [
  { id: 'agentic_planner', name: 'Topic Research & Planning' },
  { id: 'lightweight_outline', name: 'Outline & Metadata Generation' },
  { id: 'content_expansion', name: 'Deep Creative Writing' },
  { id: 'seo_audit', name: 'Pre-Publication SEO Audit' },
  { id: 'image_gen', name: 'Featured Image Generation' },
];

export default async function ModelsPage() {
  const configs = await db.modelRoutingConfig.findMany();

  const getConfig = (taskId: string) => configs.find(c => c.taskName === taskId) || {
    primaryModelName: '9router/gemini-3.6-flash',
    fallback1ModelName: 'gemini-3.6-flash',
    fallback2ModelName: 'gpt-4o-mini'
  };

  async function saveConfig(formData: FormData) {
    'use server';
    const taskId = formData.get('taskId') as string;
    await db.modelRoutingConfig.upsert({
      where: { taskName: taskId },
      update: {
        primaryModelName: formData.get('primary') as string,
        fallback1ModelName: formData.get('fallback1') as string,
        fallback2ModelName: formData.get('fallback2') as string,
      },
      create: {
        taskName: taskId,
        primaryModelName: formData.get('primary') as string,
        fallback1ModelName: formData.get('fallback1') as string,
        fallback2ModelName: formData.get('fallback2') as string,
      }
    });
    revalidatePath('/admin/settings/models');
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          ⚙️ Model Routing & Provider Matrix
        </h1>
        <Button variant="outline">Test Connections</Button>
      </div>

      <div className="space-y-4">
        {defaultTasks.map(task => {
          const config = getConfig(task.id);
          return (
            <Card key={task.id}>
              <CardHeader className="bg-gray-50 border-b py-3">
                <CardTitle className="text-lg">{task.name}</CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <form action={saveConfig} className="grid grid-cols-4 gap-4 items-end">
                  <input type="hidden" name="taskId" value={task.id} />

                  <div className="space-y-1">
                    <label className="text-sm font-medium">Primary Route</label>
                    <Input name="primary" defaultValue={config.primaryModelName} />
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium">Fallback 1</label>
                    <Input name="fallback1" defaultValue={config.fallback1ModelName} />
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium">Fallback 2</label>
                    <Input name="fallback2" defaultValue={config.fallback2ModelName} />
                  </div>

                  <Button type="submit">Save Changes</Button>
                </form>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
