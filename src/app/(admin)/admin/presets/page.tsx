import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { revalidatePath } from "next/cache";

export default async function PresetsPage() {
  const presets = await db.promptPreset.findMany();

  const getPreset = (pattern: string) => presets.find(p => p.pattern === pattern)?.systemPrompt || `You are an expert content writer...\n\nUse these tags:\n{{topic}}\n{{primary_keyword}}`;

  const patterns = ['How-To', 'Listicle', 'Deep Analysis', 'News/Hot Topic'];

  async function savePreset(formData: FormData) {
    'use server';
    const pattern = formData.get('pattern') as string;
    await db.promptPreset.upsert({
      where: { pattern },
      update: { systemPrompt: formData.get('systemPrompt') as string },
      create: { pattern, systemPrompt: formData.get('systemPrompt') as string }
    });
    revalidatePath('/admin/presets');
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          📝 Prompt Presets & Pattern Studio
        </h1>
      </div>

      <Tabs defaultValue={patterns[0]} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          {patterns.map(p => (
            <TabsTrigger key={p} value={p}>{p}</TabsTrigger>
          ))}
        </TabsList>

        {patterns.map(pattern => (
          <TabsContent key={pattern} value={pattern}>
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="flex flex-wrap gap-2 mb-4">
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">{'{{topic}}'}</span>
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">{'{{primary_keyword}}'}</span>
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">{'{{secondary_keywords}}'}</span>
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">{'{{target_audience}}'}</span>
                </div>

                <form action={savePreset} className="space-y-4">
                  <input type="hidden" name="pattern" value={pattern} />
                  <textarea
                    name="systemPrompt"
                    defaultValue={getPreset(pattern)}
                    className="w-full h-96 p-4 font-mono text-sm border rounded-md"
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" type="button">Live Sandbox Test</Button>
                    <Button type="submit">Save Pattern</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
