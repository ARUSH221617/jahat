import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, Rocket, RefreshCw, Save } from "lucide-react";
import { revalidatePath } from "next/cache";

export default async function PlannerPage() {
  const posts = await db.scheduledPost.findMany({
    orderBy: { scheduledFor: 'asc' },
    take: 7,
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          📅 Weekly Planner
        </h1>
        <div className="flex gap-2">
          <form action={async () => {
            'use server';
            await fetch(process.env.NEXT_PUBLIC_BASE_URL + '/api/cron/weekly-planner', {
              headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }
            });
            revalidatePath('/admin/planner');
          }}>
            <Button type="submit" variant="outline" className="flex items-center gap-2">
              <Search className="h-4 w-4" /> Research Trends
            </Button>
          </form>
          <Button className="flex items-center gap-2">
            <Save className="h-4 w-4" /> Save
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {posts.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            No posts scheduled. Click &quot;Research Trends&quot; to generate the weekly plan.
          </div>
        ) : (
          posts.map(post => (
            <Card key={post.id} className="overflow-hidden">
              <CardHeader className="bg-gray-50 pb-4 border-b">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <span className="text-primary font-mono text-sm">
                        {new Date(post.scheduledFor).toLocaleDateString('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit' }).toUpperCase()}
                      </span>
                      | Topic: &quot;{post.topic}&quot;
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm">✏️ Edit</Button>
                    <form action={async () => {
                       'use server';
                       // call single day refresh
                    }}>
                       <Button variant="outline" size="sm" type="submit"><RefreshCw className="h-4 w-4 mr-1" /> Refresh</Button>
                    </form>
                    <form action={async () => {
                       'use server';
                       await fetch(process.env.NEXT_PUBLIC_BASE_URL + '/api/cron/daily-publisher', {
                          headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }
                       });
                       revalidatePath('/admin/planner');
                    }}>
                       <Button size="sm" type="submit"><Rocket className="h-4 w-4 mr-1" /> Publish Now</Button>
                    </form>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4 flex gap-4 items-center text-sm">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Status:</span>
                  <Badge variant={post.status === 'PUBLISHED' ? 'default' : 'secondary'}>
                    {post.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold">KW:</span>
                  <code className="bg-gray-100 px-2 py-1 rounded text-primary">{post.primaryKeyword}</code>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
