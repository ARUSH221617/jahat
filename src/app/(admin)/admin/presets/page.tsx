"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { toast } from "sonner";
import {
  FileCode2,
  Plus,
  Play,
  Save,
  Trash2,
  Copy,
  Sparkles,
  Loader2,
  Code2,
  FileText,
  Sliders,
  CheckCircle2,
  Layers,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface PromptPreset {
  id?: string;
  pattern: string;
  systemPrompt: string;
  category?: "agent_pipeline" | "content_format" | "custom";
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

const DEFAULT_PATTERNS: PromptPreset[] = [
  // 1. Core Pipeline Agents
  {
    pattern: "Planner-Editorial",
    category: "agent_pipeline",
    description: "عامل استراتژیست محتوا و برنامه‌ریزی تقویم هفتگی مقالات",
    systemPrompt: `You are an expert content strategist and educational blog architect.
Generate a high-impact editorial calendar for the coming week.
Each post must target real search intent and connect with students or learners.

Available variables:
- Number of Days: {{days_count}}
- Platform Focus: {{platform_focus}}
- Target Audience: {{target_audience}}

Output strictly a JSON array of objects with keys: title, topic, primaryKeyword.`,
  },
  {
    pattern: "Planner-Rebuild",
    category: "agent_pipeline",
    description: "عامل بازتولید و بهبود ایده یا عنوان مقاله زمان‌بندی‌شده",
    systemPrompt: `You are a senior content director specializing in editorial refinement.
Rebuild and enhance this editorial plan item for the Jahat educational platform.

Current title: {{title}}
Current topic: {{topic}}
Current primary keyword: {{primary_keyword}}
Admin Instructions: {{admin_instructions}}

Return strictly a single JSON object with keys: title, topic, primaryKeyword.`,
  },
  {
    pattern: "Outline-Generator",
    category: "agent_pipeline",
    description: "عامل ایجاد سرفصل‌ها و ساختار منسجم مقاله قبل از نگارش",
    systemPrompt: `You are an instructional architect creating comprehensive blog post outlines.
Create an exhaustive, structured outline for the topic: {{topic}}.

Guidelines:
- Primary Keyword: {{primary_keyword}}
- Target Audience: {{target_audience}}
- Brand Voice: {{brand_voice}}

Structure must include:
1. Hook & Introduction
2. Core Conceptual Pillars (H2/H3)
3. Practical Implementation & Code/Step-by-Step Walkthrough
4. Common Pitfalls & FAQs
5. Actionable Conclusion & CTA`,
  },
  {
    pattern: "Content-Expansion",
    category: "agent_pipeline",
    description: "عامل نگارش متن کامل، جذاب و تعاملی مقاله بر اساس ساختار",
    systemPrompt: `You are a master Persian copywriter and technical educator for Jahat.
Write an in-depth, highly engaging long-form article based on this outline:
{{outline}}

Guidelines:
- Topic: {{topic}}
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}
- Brand Tone: {{brand_voice}}
- Brand Context & Knowledge: {{brand_memory_context}}

Ensure fluent Persian phrasing, clear headings (H2, H3), bullet points, and code/example blocks where appropriate.`,
  },
  {
    pattern: "Auto-Mention-Linker",
    category: "agent_pipeline",
    description: "عامل هوشمند شناسایی و درج منشن دوره‌ها، محصولات و لینک‌های داخلی",
    systemPrompt: `You are an internal linking and product recommendation specialist.
Analyze the article content and naturally integrate contextual mentions of relevant Jahat courses and internal topics.

Available Course Catalog & Context:
{{courses_catalog}}

Constraints:
- Maintain natural reading flow without keyword stuffing or forced links.
- Maximum 1-2 course callouts per 1000 words.
- Embed contextual recommendation callout cards in HTML where highest value is provided.`,
  },
  {
    pattern: "SEO-Audit",
    category: "agent_pipeline",
    description: "عامل ممیزی خودکار ۱۰۰ امتیازی سئو، اسکیما و کلمات کلیدی",
    systemPrompt: `You are an expert SEO auditor and technical copywriter.
Analyze the provided blog post draft against a 100-point rubric considering search intent, keyword prominence, readability, heading structure, and meta tags.
Target Primary Keyword: {{primary_keyword}}
Post Title: {{title}}

Return strictly a valid JSON object without markdown fences, with these exact keys:
{
  "score": number, // 0-100
  "critique": ["point 1", "point 2", "point 3"],
  "jsonLd": "string containing schema.org JSON-LD Article snippet",
  "suggestions": ["actionable fix 1", "actionable fix 2"],
  "optimizedContent": "The refined article content if score < 88, otherwise original content"
}`,
  },
  {
    pattern: "Image-Gen-Prompt",
    category: "agent_pipeline",
    description: "عامل نگارش پرامپت حرفه‌ای برای تولید تصاویر شاخص وبلاگ",
    systemPrompt: `You are a visual design prompt engineer for modern tech and educational graphics.
Create an ultra-clean, minimal 3D/vector illustration prompt for the article topic: {{topic}}
Primary Keyword: {{primary_keyword}}

Style Guidelines:
- Jahat Brand Color Palette: Deep Blue (#023047), Sky Cyan (#219ebc), Amber Gold (#ffb703)
- Modern isometric or clean studio render, high contrast, clean backdrop, no distorted text or illegible typography.`,
  },

  // 2. Content Formats / Styles
  {
    pattern: "How-To",
    category: "content_format",
    description: "قالب راهنمای گام‌به‌گام و پروژه‌محور",
    systemPrompt: `You are an expert technical and instructional copywriter.
Write an actionable, step-by-step How-To guide for the topic: {{topic}}.

Guidelines:
- Target Audience: {{target_audience}}
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}
- Tone: {{brand_voice}}

Structure:
1. Catchy hook explaining the problem and why this method works.
2. Prerequisites / Requirements checklist.
3. Numbered Step-by-Step implementation with practical examples.
4. Troubleshooting common mistakes.
5. Conclusion and next steps.`,
  },
  {
    pattern: "Listicle",
    category: "content_format",
    description: "قالب مقالات فهرستی جذاب و مقایسه‌ای",
    systemPrompt: `You are a viral educational content creator.
Write an engaging listicle post about: {{topic}}.

Guidelines:
- Target Audience: {{target_audience}}
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}

Structure:
1. High-energy introduction highlighting the significance of the list.
2. 5 to 7 curated, distinct items with descriptive subheadings (H2/H3).
3. Pros, cons, or key takeaways for each item.
4. Summary comparison and personal recommendation.`,
  },
  {
    pattern: "Deep Analysis",
    category: "content_format",
    description: "قالب تحلیل جامع، عمیق و آکادمیک",
    systemPrompt: `You are a senior domain researcher and thought leader.
Write a comprehensive deep-dive analysis on: {{topic}}.

Guidelines:
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}
- Tone: Analytical, data-informed, authoritative

Structure:
1. Executive Summary & Context.
2. Fundamental Principles and Architectural breakdown.
3. Comparative Matrix & Trade-off evaluation.
4. Future trends, industry impact, and practical recommendations.`,
  },
  {
    pattern: "News/Hot Topic",
    category: "content_format",
    description: "قالب پوشش اخبار و ترندهای روز آموزشی/تکنولوژی",
    systemPrompt: `You are a dynamic tech journalist.
Write an insightful news breakdown on the recent development: {{topic}}.

Guidelines:
- Primary Keyword: {{primary_keyword}}
- Key Insight: Explain why this matters right now.
- Tone: Objective, urgent, engaging.`,
  },
];

const AVAILABLE_VARIABLES = [
  { tag: "{{topic}}", desc: "موضوع اصلی مقاله" },
  { tag: "{{primary_keyword}}", desc: "کلمه کلیدی اصلی سئو" },
  { tag: "{{secondary_keywords}}", desc: "کلمات کلیدی فرعی" },
  { tag: "{{title}}", desc: "عنوان مقاله / برنامه" },
  { tag: "{{outline}}", desc: "ساختار و سرفصل‌های مصوب مقاله" },
  { tag: "{{target_audience}}", desc: "مخاطبان هدف (دانش‌آموزان، توسعه‌دهندگان، والدین)" },
  { tag: "{{brand_voice}}", desc: "لحن و شخصیت برند" },
  { tag: "{{brand_memory_context}}", desc: "متن بازیابی‌شده از حافظه برند (RAG)" },
  { tag: "{{courses_catalog}}", desc: "لیست دوره‌ها و متادیتا جهت منشن هوشمند" },
  { tag: "{{admin_instructions}}", desc: "دستورالعمل‌های مستقیم مدیر در بازتولید" },
  { tag: "{{word_count}}", desc: "تعداد کلمات هدف مقاله" },
];

export default function PresetsPage() {
  const [presets, setPresets] = useState<PromptPreset[]>([]);
  const [activePattern, setActivePattern] = useState<string>("How-To");
  const [currentPrompt, setCurrentPrompt] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // New Pattern Dialog
  const [isNewPatternOpen, setIsNewPatternOpen] = useState(false);
  const [newPatternName, setNewPatternName] = useState("");

  // Sandbox Test Dialog
  const [isSandboxOpen, setIsSandboxOpen] = useState(false);
  const [sandboxVariables, setSandboxVariables] = useState<Record<string, string>>({});
  const [isRunningTest, setIsRunningTest] = useState(false);
  const [sandboxOutput, setSandboxOutput] = useState<string>("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Merge DB presets with DEFAULT_PATTERNS to guarantee all pipeline agents are always visible and customizable
  const loadPresets = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/presets");
      if (!res.ok) throw new Error("Failed to load presets");
      const dbPresets: PromptPreset[] = await res.json();

      // Create a map from DEFAULT_PATTERNS
      const presetMap = new Map<string, PromptPreset>();
      DEFAULT_PATTERNS.forEach((def) => {
        presetMap.set(def.pattern, { ...def });
      });

      // Override with DB saved presets
      if (Array.isArray(dbPresets)) {
        dbPresets.forEach((dbP) => {
          const existing = presetMap.get(dbP.pattern);
          presetMap.set(dbP.pattern, {
            ...existing,
            ...dbP,
            category: existing?.category || "custom",
            description: existing?.description || "الگوی سفارشی کاربر",
          });
        });
      }

      const mergedList = Array.from(presetMap.values());
      setPresets(mergedList);

      const match = mergedList.find((p) => p.pattern === activePattern) || mergedList[0];
      if (match) {
        setActivePattern(match.pattern);
        setCurrentPrompt(match.systemPrompt);
      }
    } catch (err: any) {
      toast.error(err.message || "Error loading presets");
      setPresets(DEFAULT_PATTERNS);
      setCurrentPrompt(DEFAULT_PATTERNS[0].systemPrompt);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPresets();
  }, []);

  // Switch pattern
  const handleSelectPattern = (pattern: string) => {
    setActivePattern(pattern);
    const found = presets.find((p) => p.pattern === pattern);
    if (found) {
      setCurrentPrompt(found.systemPrompt);
    } else {
      const defaultFound = DEFAULT_PATTERNS.find((p) => p.pattern === pattern);
      setCurrentPrompt(defaultFound ? defaultFound.systemPrompt : "");
    }
  };

  // Insert Variable at Cursor
  const insertVariable = (variableTag: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = currentPrompt;
    const newText = text.substring(0, start) + variableTag + text.substring(end);
    setCurrentPrompt(newText);

    // Reposition cursor after tag
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + variableTag.length,
        start + variableTag.length
      );
    }, 50);
  };

  // Save Pattern
  const handleSavePreset = async () => {
    if (!activePattern.trim() || !currentPrompt.trim()) {
      toast.error("نام الگو و متن پرامپت نمی‌تواند خالی باشد.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pattern: activePattern,
          systemPrompt: currentPrompt,
        }),
      });

      if (!res.ok) throw new Error("خطا در ذخیره‌سازی الگو");

      toast.success(`الگوی "${activePattern}" با موفقیت ذخیره شد.`);
      loadPresets();
    } catch (err: any) {
      toast.error(err.message || "ذخیره ناموفق بود");
    } finally {
      setIsSaving(false);
    }
  };

  // Create New Pattern
  const handleCreatePattern = async () => {
    if (!newPatternName.trim()) return;
    const clean = newPatternName.trim();
    if (presets.some((p) => p.pattern.toLowerCase() === clean.toLowerCase())) {
      toast.error("الگویی با این نام از قبل وجود دارد.");
      return;
    }

    const newPreset: PromptPreset = {
      pattern: clean,
      systemPrompt: `You are an expert AI writer specialized in ${clean}.\n\nWrite an article about: {{topic}}\nPrimary Keyword: {{primary_keyword}}`,
    };

    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPreset),
      });
      if (!res.ok) throw new Error("خطا در ایجاد الگو");

      toast.success(`الگوی جدید "${clean}" ایجاد شد.`);
      setIsNewPatternOpen(false);
      setNewPatternName("");
      setActivePattern(clean);
      setCurrentPrompt(newPreset.systemPrompt);
      loadPresets();
    } catch (err: any) {
      toast.error(err.message || "خطا در ایجاد الگو");
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Pattern
  const handleDeletePattern = async (id?: string, patternName?: string) => {
    if (!id && !patternName) return;
    try {
      if (id) {
        await fetch(`/api/admin/presets/${id}`, { method: "DELETE" });
      }
      toast.success("الگو حذف شد.");
      loadPresets();
    } catch (e) {
      toast.error("خطا در حذف الگو");
    }
  };

  // Open Sandbox Test
  const handleOpenSandbox = () => {
    // Detect variables in currentPrompt
    const matches = currentPrompt.match(/{{\s*([a-zA-Z0-9_-]+)\s*}}/g) || [];
    const varMap: Record<string, string> = {};
    matches.forEach((m) => {
      const key = m.replace(/[{}]/g, "").trim();
      varMap[key] =
        key === "topic"
          ? "آموزش گیت هاب و ابزارهای CI/CD"
          : key === "primary_keyword"
          ? "آموزش گیت هاب"
          : key === "target_audience"
          ? "برنامه نویسان جونیور"
          : key === "brand_voice"
          ? "دوستانه و حرفه‌ای"
          : "نمونه مقدار";
    });

    setSandboxVariables(varMap);
    setSandboxOutput("");
    setIsSandboxOpen(true);
  };

  // Execute Sandbox Test
  const handleRunSandboxTest = async () => {
    setIsRunningTest(true);
    setSandboxOutput("");
    try {
      const res = await fetch("/api/admin/presets/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: currentPrompt,
          variables: sandboxVariables,
        }),
      });

      if (!res.ok) throw new Error("تست پرامپت با خطا مواجه شد");
      const result = await res.json();
      setSandboxOutput(result.output || "خروجی دریافت نشد.");
    } catch (err: any) {
      toast.error(err.message || "خطا در اجرای تست");
    } finally {
      setIsRunningTest(false);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-neutral-900 p-6 rounded-xl border shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600 dark:bg-purple-950/50">
            <FileCode2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              استودیو الگوها و پرامپت‌ها (Prompt Pattern Studio)
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              طراحی، سفارشی‌سازی و تست پرامپت‌های ساختاریافته مورد استفاده در پلنر هوش مصنوعی
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="gap-1.5 border-primary/30 text-primary"
            onClick={handleOpenSandbox}
          >
            <Play className="w-4 h-4 text-emerald-500 fill-emerald-500" />
            تست زنده در محیط ایزوله (Sandbox)
          </Button>
          <Button
            onClick={handleSavePreset}
            loading={isSaving}
            loadingText="در حال ذخیره الگو..."
            className="gap-1.5"
          >
            <Save className="w-4 h-4" />
            ذخیره تغییرات الگو
          </Button>
        </div>
      </div>

      {/* Main Studio Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Patterns Sidebar (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-semibold flex items-center gap-1.5 text-muted-foreground">
              <Layers className="w-4 h-4" />
              الگوها و عامل‌های خط لوله
            </h3>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={() => setIsNewPatternOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              الگوی جدید
            </Button>
          </div>

          {/* Group 1: Pipeline Core Agents */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 px-1 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              عامل‌های هوشمند خط لوله (Pipeline Agents)
            </span>
            {presets
              .filter((p) => p.category === "agent_pipeline")
              .map((preset) => {
                const isActive = preset.pattern === activePattern;
                return (
                  <div
                    key={preset.pattern}
                    onClick={() => handleSelectPattern(preset.pattern)}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                      isActive
                        ? "bg-purple-50/90 border-purple-400 dark:bg-purple-950/60 dark:border-purple-700 shadow-sm"
                        : "bg-white dark:bg-neutral-900 hover:bg-muted/50 border-neutral-200 dark:border-neutral-800"
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 pr-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold truncate">{preset.pattern}</span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1 font-normal bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border-purple-200">
                          Agent
                        </Badge>
                      </div>
                      {preset.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-1">
                          {preset.description}
                        </p>
                      )}
                    </div>
                    {preset.id && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-rose-500 shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePattern(preset.id, preset.pattern);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
          </div>

          {/* Group 2: Content Formats & Custom */}
          <div className="space-y-1.5 pt-2 border-t">
            <span className="text-[11px] font-bold text-muted-foreground px-1 uppercase tracking-wider flex items-center gap-1">
              <FileText className="w-3 h-3" />
              قالب‌های نگارش محتوا (Formats & Custom)
            </span>
            {presets
              .filter((p) => p.category !== "agent_pipeline")
              .map((preset) => {
                const isActive = preset.pattern === activePattern;
                return (
                  <div
                    key={preset.pattern}
                    onClick={() => handleSelectPattern(preset.pattern)}
                    className={`p-2.5 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${
                      isActive
                        ? "bg-purple-50/80 border-purple-300 dark:bg-purple-950/40 dark:border-purple-800 shadow-sm"
                        : "bg-white dark:bg-neutral-900 hover:bg-muted/50 border-neutral-200 dark:border-neutral-800"
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 pr-1">
                      <span className="text-xs font-bold block truncate">{preset.pattern}</span>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {preset.description || preset.systemPrompt.slice(0, 40) + "..."}
                      </p>
                    </div>
                    {preset.id && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-rose-500 shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePattern(preset.id, preset.pattern);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>

        {/* Right Studio Editor (8 Cols) */}
        <div className="lg:col-span-8 space-y-4">
          <Card className="bg-white dark:bg-neutral-900">
            <CardHeader className="pb-3 border-b">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-purple-600" />
                  ویرایشگر دستورالعمل: <Badge variant="secondary">{activePattern}</Badge>
                </CardTitle>
                <div className="text-xs text-muted-foreground font-mono">
                  طول متن: {currentPrompt.length} کاراکتر
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              {/* Variables Insertion Toolbar */}
              <div className="space-y-1.5 bg-muted/40 p-3 rounded-lg border">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <Wand2 className="w-3.5 h-3.5 text-purple-500" />
                    متغیرهای داینامیک سیستم (کلیک کنید تا در موقعیت نشانگر درج شود):
                  </Label>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {AVAILABLE_VARIABLES.map((v) => (
                    <Button
                      key={v.tag}
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs font-mono bg-white dark:bg-neutral-950 border-dashed hover:border-purple-500 hover:text-purple-600"
                      onClick={() => insertVariable(v.tag)}
                      title={v.desc}
                    >
                      {v.tag}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Code Monospace Textarea */}
              <div className="relative">
                <Textarea
                  ref={textareaRef}
                  value={currentPrompt}
                  onChange={(e) => setCurrentPrompt(e.target.value)}
                  placeholder="متن پرامپت سیستم و قالب تولید محتوا را وارد کنید..."
                  className="font-mono text-xs leading-relaxed min-h-[420px] bg-neutral-50 dark:bg-neutral-950 border-2 focus-visible:ring-purple-500 p-4"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* New Pattern Modal */}
      <Dialog open={isNewPatternOpen} onOpenChange={setIsNewPatternOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>ایجاد الگوی محتوایی جدید</DialogTitle>
            <DialogDescription>
              نام قالب یا سبک تولید محتوای جدید را وارد کنید (مثلاً: Case Study, Comparison).
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Label className="text-xs font-semibold mb-1 block">نام الگو (Pattern Name)</Label>
            <Input
              value={newPatternName}
              onChange={(e) => setNewPatternName(e.target.value)}
              placeholder="مثلاً: Case Study"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsNewPatternOpen(false)}
              disabled={isSaving}
            >
              انصراف
            </Button>
            <Button
              onClick={handleCreatePattern}
              loading={isSaving}
              loadingText="در حال ایجاد الگو..."
              disabled={!newPatternName.trim()}
            >
              ایجاد الگو
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sandbox Test Modal */}
      <Dialog open={isSandboxOpen} onOpenChange={setIsSandboxOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Play className="w-5 h-5 text-emerald-500 fill-emerald-500" />
              تست زنده پرامپت در محیط ایزوله هوش مصنوعی
            </DialogTitle>
            <DialogDescription>
              مقادیر فرضی برای متغیرهای این الگو را تنظیم کرده و خروجی زنده مدل را مشاهده نمایید.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Dynamic Inputs for variables */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/30 p-3 rounded-lg border max-h-48 overflow-y-auto">
              {Object.keys(sandboxVariables).map((vKey) => (
                <div key={vKey} className="space-y-1">
                  <Label className="text-xs font-mono font-semibold">
                    {`{{${vKey}}}`}
                  </Label>
                  <Input
                    value={sandboxVariables[vKey]}
                    onChange={(e) =>
                      setSandboxVariables((prev) => ({
                        ...prev,
                        [vKey]: e.target.value,
                      }))
                    }
                    className="h-8 text-xs bg-white dark:bg-neutral-950"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button
                onClick={handleRunSandboxTest}
                loading={isRunningTest}
                loadingText="در حال اجرای آزمایشی..."
                className="gap-1.5"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                اجرای آزمایشی پرامپت
              </Button>
            </div>

            {/* Test Output */}
            {sandboxOutput && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-muted-foreground">
                  خروجی تولید شده توسط مدل:
                </Label>
                <div className="p-4 rounded-lg bg-neutral-900 text-neutral-100 font-mono text-xs leading-relaxed max-h-72 overflow-y-auto border whitespace-pre-wrap">
                  {sandboxOutput}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSandboxOpen(false)}>
              بستن
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
