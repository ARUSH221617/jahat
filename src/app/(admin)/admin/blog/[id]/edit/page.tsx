import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default async function PostInspectionPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const post = await db.post.findUnique({
    where: { id },
  });

  if (!post) {
    notFound();
  }

  // Mock SEO data since it's not stored in Post explicitly right now
  const seoScore = 92;

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      {/* LEFT: Editor Panel */}
      <div className="w-2/3 border-r p-6 overflow-y-auto bg-white">
        <div className="flex justify-between items-center mb-6">
           <h1 className="text-2xl font-bold">Inspector: {post.title}</h1>
           <div className="space-x-2">
             <Button variant="outline">Save Draft</Button>
             <Button>Publish to CMS</Button>
           </div>
        </div>

        <div className="space-y-4">
           <Input defaultValue={post.title} className="text-lg font-bold" />
           <textarea
             defaultValue={post.content}
             className="w-full h-[600px] p-4 font-mono text-sm border rounded-md"
           />
        </div>
      </div>

      {/* RIGHT: SEO Agent Inspector Panel */}
      <div className="w-1/3 p-6 overflow-y-auto bg-gray-50 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">SEO Score</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col items-center">
            <div className="w-32 h-32 rounded-full border-8 border-green-500 flex items-center justify-center text-4xl font-bold text-green-700">
               {seoScore}
            </div>
            <Button variant="outline" className="mt-4 w-full">Force SEO Re-Audit</Button>
          </CardContent>
        </Card>

        <Card>
           <CardHeader>
             <CardTitle className="text-sm">Critique Breakdown</CardTitle>
           </CardHeader>
           <CardContent className="space-y-2 text-sm">
              <div className="flex items-start gap-2"><span className="text-green-500">🟢</span> Flesh-Kincaid Readability: Grade 8</div>
              <div className="flex items-start gap-2"><span className="text-green-500">🟢</span> Intent Match: Informational</div>
              <div className="flex items-start gap-2"><span className="text-red-500">🔴</span> Primary keyword missing in H2</div>
           </CardContent>
        </Card>

        <Card>
           <CardHeader>
             <CardTitle className="text-sm">Metadata & Schema</CardTitle>
           </CardHeader>
           <CardContent className="space-y-4">
             <div className="space-y-1">
               <label className="text-xs font-bold text-gray-500">Meta Title</label>
               <Input defaultValue={post.metaTitle || post.title} />
             </div>
             <div className="space-y-1">
               <label className="text-xs font-bold text-gray-500">Meta Description</label>
               <textarea className="w-full text-sm border rounded p-2" defaultValue={post.metaDescription || post.excerpt || ''} />
             </div>
           </CardContent>
        </Card>

        <Card>
           <CardHeader>
             <CardTitle className="text-sm flex justify-between items-center">
                Featured Image
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs">🔄 Regen</Button>
             </CardTitle>
           </CardHeader>
           <CardContent>
             {post.featuredImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={post.featuredImage} alt="Featured" className="w-full rounded" />
             ) : (
                <div className="bg-gray-200 w-full h-32 rounded flex items-center justify-center text-gray-500 text-sm">No image generated</div>
             )}
           </CardContent>
        </Card>
      </div>
    </div>
  );
}
