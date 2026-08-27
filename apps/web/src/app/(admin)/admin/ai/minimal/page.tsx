"use client";

import { useState } from "react";
import {
  Terminal,
  Activity,
  Cpu,
  Database,
  Play,
  RotateCw,
  ArrowUpRight,
  Shield,
  Layers,
  Sparkles,
} from "lucide-react";

export default function MinimalAIDashboard() {
  const [filter, setFilter] = useState("all");

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-12 font-mono text-xs" dir="rtl">
      {/* Minimal Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1">
          <span className="text-[10px] text-muted-foreground uppercase tracking-widest">// AI SYSTEM KERNEL</span>
          <h1 className="text-xl font-bold tracking-tight text-foreground font-sans">جهت AI Core • وضعیت مانیتورینگ</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-muted text-foreground border border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            ENGINE_ONLINE
          </span>
          <button className="px-3 py-1 bg-foreground text-background rounded hover:opacity-90 font-sans text-xs">
            + اجرای پایپ‌لاین
          </button>
        </div>
      </div>

      {/* Grid Status Metrics (Swiss / Monospace Style) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-border border border-border">
        {[
          { label: "REQUESTS_24H", val: "14,850", sub: "99.98% SUCCESS" },
          { label: "TOKEN_CONSUMPTION", val: "2,419,800", sub: "QUOTA: SAFE" },
          { label: "AVG_LATENCY", val: "420ms", sub: "P95: 840ms" },
          { label: "BULLMQ_ACTIVE_WORKERS", val: "4 QUEUES", sub: "0 FAILED" },
        ].map((item, i) => (
          <div key={i} className="bg-background p-5 space-y-2">
            <span className="text-[10px] text-muted-foreground block">{item.label}</span>
            <div className="text-xl font-bold tracking-tight">{item.val}</div>
            <div className="text-[10px] text-emerald-600 font-semibold">{item.sub}</div>
          </div>
        ))}
      </div>

      {/* Pipelines & Routing Matrix */}
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-bold uppercase tracking-wider text-muted-foreground font-sans">
            پایپ‌لاین‌ها و مدل‌های پیکربندی‌شده
          </span>
          <div className="flex gap-2">
            {["all", "active", "idle"].map((t) => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`px-2 py-0.5 rounded text-[11px] ${
                  filter === t ? "bg-muted font-bold text-foreground" : "text-muted-foreground"
                }`}
              >
                [{t}]
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-border border border-border">
          {[
            { id: "PIPE-01", name: "Blog Auto-Generator", model: "openai/gpt-4o", circuit: "CLOSED", queue: "ai.blog.write", status: "PROCESSING" },
            { id: "PIPE-02", name: "Interactive Exam Correction", model: "anthropic/claude-3.5-sonnet", circuit: "CLOSED", queue: "ai.exam.analyze", status: "READY" },
            { id: "PIPE-03", name: "Student RAG Tutor Stream", model: "deepseek/deepseek-r1", circuit: "CLOSED", queue: "ai.tutor.stream", status: "STREAMING" },
            { id: "PIPE-04", name: "pgvector Knowledge Sync", model: "openai/text-embedding-3-small", circuit: "CLOSED", queue: "ai.embeddings.sync", status: "READY" },
          ].map((row, i) => (
            <div
              key={i}
              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-muted/30 transition"
            >
              <div className="flex items-center gap-4">
                <span className="text-muted-foreground text-[10px]">{row.id}</span>
                <div>
                  <div className="font-bold text-foreground font-sans text-sm">{row.name}</div>
                  <div className="text-[11px] text-muted-foreground">
                    MODEL: {row.model} • QUEUE: {row.queue}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 text-left">
                <div className="text-[10px]">
                  CIRCUIT: <span className="text-emerald-500 font-bold">{row.circuit}</span>
                </div>
                <div className="px-2 py-0.5 rounded bg-muted text-[10px] font-bold">
                  {row.status}
                </div>
                <button className="p-1 hover:bg-muted rounded">
                  <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Terminal / Raw Event Logs Preview */}
      <div className="border border-border p-4 bg-muted/10 space-y-3">
        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" />
            <span>REALTIME_LOGS // BullMQ & Fastify</span>
          </span>
          <span>AUTOSCROLL: ON</span>
        </div>
        <div className="space-y-1 font-mono text-[11px] text-muted-foreground">
          <div>[23:20:12.140] INFO  (ai.blog.write): Stage 2 Research complete for topic: "بهترین روش‌های یادگیری برنامه‌نویسی"</div>
          <div>[23:20:14.280] INFO  (ai.tutor.stream): Generating SSE tokens for user session `usr_9102` (DeepSeek-R1)</div>
          <div>[23:20:18.910] DEBUG (pgvector): Cosine similarity query returned 4 chunks in 14ms (Course ID: #12)</div>
        </div>
      </div>
    </div>
  );
}
