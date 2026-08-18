import { db } from "@/lib/db";
import { Prisma } from "@prisma/client";

export interface MetricIngestItem {
  postId: string;
  date: string | Date; // YYYY-MM-DD
  impressions?: number;
  clicks?: number;
  ctr?: number;
  avgPosition?: number;
  pageViews?: number;
  engagementTime?: number;
  scrollDepth?: number;
  commercialClicks?: number;
  conversions?: number;
  revenue?: number;
}

export async function ingestPerformanceMetrics(metrics: MetricIngestItem[]) {
  const results: any[] = [];

  for (const item of metrics) {
    const recordDate = new Date(item.date);
    recordDate.setHours(0, 0, 0, 0);

    const record = await db.contentPerformance.upsert({
      where: {
        postId_date: {
          postId: item.postId,
          date: recordDate,
        },
      },
      create: {
        postId: item.postId,
        date: recordDate,
        impressions: item.impressions || 0,
        clicks: item.clicks || 0,
        ctr: item.ctr || 0,
        avgPosition: item.avgPosition || null,
        pageViews: item.pageViews || 0,
        engagementTime: item.engagementTime || 0,
        scrollDepth: item.scrollDepth || 0,
        commercialClicks: item.commercialClicks || 0,
        conversions: item.conversions || 0,
        revenue: item.revenue ? new Prisma.Decimal(item.revenue) : new Prisma.Decimal(0),
      },
      update: {
        impressions: item.impressions !== undefined ? item.impressions : undefined,
        clicks: item.clicks !== undefined ? item.clicks : undefined,
        ctr: item.ctr !== undefined ? item.ctr : undefined,
        avgPosition: item.avgPosition !== undefined ? item.avgPosition : undefined,
        pageViews: item.pageViews !== undefined ? item.pageViews : undefined,
        engagementTime: item.engagementTime !== undefined ? item.engagementTime : undefined,
        scrollDepth: item.scrollDepth !== undefined ? item.scrollDepth : undefined,
        commercialClicks: item.commercialClicks !== undefined ? item.commercialClicks : undefined,
        conversions: item.conversions !== undefined ? item.conversions : undefined,
        revenue: item.revenue !== undefined ? new Prisma.Decimal(item.revenue) : undefined,
      },
    });

    results.push(record);
  }

  return results;
}
