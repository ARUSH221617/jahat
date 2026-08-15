import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Sparkles, RefreshCw, Rocket, Edit3, Eye, Clock, Tag, Cpu } from "lucide-react";
import { revalidatePath } from "next/cache";

export default async function PlannerPage() {
  const posts = await db.scheduledPost.findMany({
    orderBy: { scheduledFor: 'asc' },
    take: 7,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PUBLISHED':
        return <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20">منتشر شده</Badge>;
      case 'GENERATING':
        return <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 hover:bg-amber-500/20 animate-pulse">در حال تولید...</Badge>;
      case 'FAILED':
        return <Badge className="bg-destructive/10 text-destructive border-destructive/20">خطا در انتشار</Badge>;
      default:
        return <Badge variant="secondary" className="bg-muted text-muted-foreground">برنامه‌ریزی شده</Badge>;
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8 font-sans text-right" dir="rtl">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card p-6 rounded-xl border border-border/60 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-primary/10 text-primary rounded-lg">
              <Calendar className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              برنامه‌ریزی و تقویم محتوایی
            </h1>
          </div>
          <p className="text-sm text-muted-foreground pr-9">
            مدیریت برنامه‌ریزی هوشمند، تحقیق ترندها و زمان‌بندی خودکار انتشار مقالات آموزشی
          </p>
        </div>

        <div className="flex items-center gap-3 self-end md:self-auto">
          <form action={async () => {
            'use server';
            await fetch((process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000') + '/api/cron/weekly-planner', {
              headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }
            });
            revalidatePath('/admin/planner');
          }}>
            <Button type="submit" variant="outline" className="gap-2 border-border/80 hover:bg-muted/50 text-xs">
              <Sparkles className="h-4 w-4 text-accent" />
              تحقیق ترندها و تولید هفتگی
            </Button>
          </form>

          <form action={async () => {
            'use server';
            await fetch((process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000') + '/api/cron/daily-publisher', {
              headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }
            });
            revalidatePath('/admin/planner');
          }}>
            <Button type="submit" className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium">
              <Rocket className="h-4 w-4" />
              انتشار خودکار پست امروز
            </Button>
          </form>
        </div>
      </div>

      {/* Content List */}
      <div className="space-y-4">
        {posts.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2 border-border/60 bg-card/50">
            <div className="max-w-md mx-auto space-y-4">
              <div className="p-4 bg-muted inline-block rounded-full">
                <Calendar className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold">هیچ پستی برنامه‌ریزی نشده است</h3>
              <p className="text-sm text-muted-foreground">
                برای تحلیل ترندهای آموزشی روز و ایجاد خودکار جدول محتوایی ۷ روز آینده، روی دکمه «تحقیق ترندها» کلیک کنید.
              </p>
            </div>
          </Card>
        ) : (
          posts.map((post) => {
            const scheduledDate = new Date(post.scheduledFor);
            const formattedDate = scheduledDate.toLocaleDateString('fa-IR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            });
            const formattedTime = scheduledDate.toLocaleTimeString('fa-IR', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <Card key={post.id} className="overflow-hidden border border-border/60 shadow-sm hover:shadow-md transition-shadow">
                <CardHeader className="bg-muted/30 pb-4 border-b border-border/40">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        <span>{formattedDate} - ساعت {formattedTime}</span>
                      </div>
                      <CardTitle className="text-base font-semibold text-foreground pt-1">
                        موضوع: «{post.topic}»
                      </CardTitle>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {getStatusBadge(post.status)}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4 pb-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 text-xs">
                  <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                    <div className="flex items-center gap-1.5 bg-background px-3 py-1.5 rounded-md border border-border/50">
                      <Tag className="h-3.5 w-3.5 text-primary" />
                      <span className="font-medium text-foreground">کلیدواژه اصلی:</span>
                      <code className="font-mono text-primary font-semibold">{post.primaryKeyword}</code>
                    </div>

                    {post.secondaryKeywords && (
                      <div className="flex items-center gap-1.5 bg-background px-3 py-1.5 rounded-md border border-border/50">
                        <Cpu className="h-3.5 w-3.5 text-accent" />
                        <span className="font-medium text-foreground">کلیدواژه‌های فرعی:</span>
                        <span>{Array.isArray(post.secondaryKeywords) ? (post.secondaryKeywords as string[]).join('، ') : String(post.secondaryKeywords)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto justify-end pt-2 md:pt-0 border-t md:border-t-0 border-border/40">
                    <Button variant="ghost" size="sm" className="h-8 text-xs gap-1 hover:bg-muted">
                      <Edit3 className="h-3.5 w-3.5" />
                      ویرایش
                    </Button>

                    <form action={async () => {
                      'use server';
                      // Single day refresh trigger action
                    }}>
                      <Button variant="outline" size="sm" type="submit" className="h-8 text-xs gap-1 border-border/60">
                        <RefreshCw className="h-3.5 w-3.5" />
                        بازتولید
                      </Button>
                    </form>

                    <form action={async () => {
                      'use server';
                      await fetch((process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000') + '/api/cron/daily-publisher', {
                        headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` }
                      });
                      revalidatePath('/admin/planner');
                    }}>
                      <Button size="sm" type="submit" className="h-8 text-xs gap-1 bg-primary text-primary-foreground hover:bg-primary/90">
                        <Rocket className="h-3.5 w-3.5" />
                        انتشار فوری
                      </Button>
                    </form>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
