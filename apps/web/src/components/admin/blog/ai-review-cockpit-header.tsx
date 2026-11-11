"use client";

import React from "react";
import Link from "next/link";
import {
  Sparkles,
  ShieldCheck,
  BookOpen,
  Layers,
  ArrowUpRight,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Cpu,
  Clock,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/admin/card";
import { Badge } from "@/components/ui/admin/badge";
import { Button } from "@/components/ui/admin/button";

export interface CockpitAiData {
  runId?: string;
  quality?: {
    overall: number;
    accuracy: number;
    searchIntent: number;
    brandCompliance: number;
    citationQuality: number;
    originality: number;
    semanticCoverage: number;
  } | null;
  sourcesCount: number;
  claimsCount: number;
  unverifiedClaimsCount: number;
  contradictedClaimsCount: number;
  totalCost?: number | string;
  totalTokens?: number;
  durationSeconds?: number;
}

export function AiReviewCockpitHeader({ aiData }: { aiData: CockpitAiData }) {
  if (!aiData.quality && !aiData.runId) return null;

  const q = aiData.quality;

  return (
    <Card className="bg-gradient-to-r from-primary/10 via-primary/5 to-card border-2 border-primary/20 shadow-md overflow-hidden" dir="rtl">
      <CardContent className="p-5 space-y-4">
        {/* Header Title & Run Link */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-primary/15 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/20 text-primary">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base flex items-center gap-2">
                کابین هوشمند ارزیابی و کیفیت تحریریه (AI Editorial Cockpit)
              </h3>
              <p className="text-xs text-muted-foreground">
                تولیدشده با ارزیابی چندبعدی، استناد به مراجع علمی و راستی‌آزمایی فکت‌ها
              </p>
            </div>
          </div>

          {aiData.runId && (
            <Link href={`/admin/ai/runs/${aiData.runId}`} target="_blank">
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs bg-background/80 hover:bg-background">
                مشاهده خط زمانی کامل فرایند
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          )}
        </div>

        {/* Quality Matrix Scores Row (PRD §39) */}
        {q && (
          <div className="grid grid-cols-3 sm:grid-cols-7 gap-2.5 text-center">
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">امتیاز کل</p>
              <p className="text-lg font-bold text-primary">{q.overall}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">دقت علمی</p>
              <p className="text-lg font-bold text-emerald-500">{q.accuracy}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">تطابق قصد</p>
              <p className="text-lg font-bold">{q.searchIntent}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">لحن برند</p>
              <p className="text-lg font-bold">{q.brandCompliance}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">کیفیت ارجاع</p>
              <p className="text-lg font-bold">{q.citationQuality}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">اصالت محتوا</p>
              <p className="text-lg font-bold">{q.originality}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-background/60 border border-border/40">
              <p className="text-[11px] text-muted-foreground">هزینه AI</p>
              <p className="text-lg font-bold text-emerald-600 font-mono">
                ${Number(aiData.totalCost || 0).toFixed(3)}
              </p>
            </div>
          </div>
        )}

        {/* Signals & Warnings Row (PRD §40) */}
        <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
          {aiData.unverifiedClaimsCount > 0 && (
            <Badge variant="outline" className="gap-1 border-amber-500/30 text-amber-600 bg-amber-500/10 py-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {aiData.unverifiedClaimsCount} ادعا نیازمند بررسی دقیق منبع
            </Badge>
          )}

          {aiData.contradictedClaimsCount > 0 && (
            <Badge variant="destructive" className="gap-1 py-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {aiData.contradictedClaimsCount} گزاره مغایر با منابع معتبر
            </Badge>
          )}

          <Badge variant="outline" className="gap-1 border-emerald-500/30 text-emerald-600 bg-emerald-500/10 py-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {aiData.claimsCount} ادعای علمی و تخصصی راستی‌آزمایی شده
          </Badge>

          <Badge variant="outline" className="gap-1 border-blue-500/30 text-blue-600 bg-blue-500/10 py-1">
            <BookOpen className="w-3.5 h-3.5" />
            {aiData.sourcesCount} مرجع و سند معتبر ثبت شده
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
