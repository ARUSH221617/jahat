import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { revalidatePath } from "next/cache";

export default async function MemoryPage() {
  const memories = await db.brandMemory.findMany({ orderBy: { createdAt: 'desc' }});

  async function addMemory(formData: FormData) {
    'use server';
    await db.brandMemory.create({
      data: {
        title: formData.get('title') as string,
        url: formData.get('url') as string,
        content: formData.get('content') as string,
        tags: formData.get('tags') as string,
      }
    });
    revalidatePath('/admin/memory');
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          🧠 Brand Voice Memory & RAG Manager
        </h1>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-1">
          <Card>
            <CardContent className="pt-6">
              <h3 className="font-bold mb-4">Ingestion Portal</h3>
              <form action={addMemory} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-sm">Title Reference</label>
                  <Input name="title" required />
                </div>
                <div className="space-y-1">
                  <label className="text-sm">URL (Optional Auto-scrape)</label>
                  <Input name="url" placeholder="https://..." />
                </div>
                <div className="space-y-1">
                  <label className="text-sm">Style Tags (comma separated)</label>
                  <Input name="tags" placeholder="Direct tone, Short paragraphs" required />
                </div>
                <div className="space-y-1">
                  <label className="text-sm">Raw Content / Guidelines</label>
                  <textarea name="content" className="w-full border p-2 rounded text-sm h-32" required></textarea>
                </div>
                <Button className="w-full">Ingest into Memory</Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="col-span-2">
          <Card>
            <CardContent className="pt-6">
              <h3 className="font-bold mb-4">Reference Memory Table</h3>

              <div className="space-y-2">
                {memories.length === 0 && <p className="text-gray-500 text-sm">No memories ingested yet.</p>}

                {memories.map(memory => (
                  <div key={memory.id} className="border rounded p-3 flex justify-between items-center">
                    <div>
                      <h4 className="font-semibold">{memory.title}</h4>
                      <p className="text-xs text-gray-500 mt-1">Tags: {memory.tags}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">VECTOR: {memory.vectorStatus}</span>
                      <Button variant="ghost" size="sm" className="text-red-500">Delete</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
