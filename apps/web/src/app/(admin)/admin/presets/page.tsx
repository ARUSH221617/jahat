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
import { Button } from "@/components/ui/admin/button";
import { Input } from "@/components/ui/admin/input";
import { Textarea } from "@/components/ui/admin/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/admin/card";
import { Badge } from "@/components/ui/admin/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/admin/dialog";
import { Label } from "@/components/ui/admin/label";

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
    description: "عامل نگارش متن کامل، جذاب و تعاملی مقاله با پشتیبانی از ویجت‌های غنی MDX",
    systemPrompt: `You are an elite Persian technical educator, instructional designer, and copywriter for Jahat.
Your task is to write an in-depth, authoritative, highly engaging, and beautifully structured long-form article based on this outline:
{{outline}}

Target Topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Secondary Keywords: {{secondary_keywords}}
Brand Tone: {{brand_voice}}
Brand Context & Knowledge: {{brand_memory_context}}

CRITICAL MDX WIDGETS & STRICT SYNTAX RULES:
Transform this article into a modern, interactive learning experience by actively leveraging these supported MDX widgets wherever relevant:

1. Mermaid Diagrams (\`\`\`mermaid):
   - ALWAYS enclose diagrams in triple backticks with 'mermaid' tag (\`\`\`mermaid ... \`\`\`). NEVER output bare 'mermaid'.
   - Use 'graph TD' / 'graph LR' / 'flowchart TD' for workflows, pipelines, conversion funnels, and step-by-step journeys.
   - SUBGRAPH SYNTAX RULE: Subgraphs MUST have an alphanumeric ID followed by a quoted label in square brackets:
     \`subgraph step1 ["عنوان فارسی"]\`
         A["نود اول"]
     \`end\`
     NEVER use spaces or raw Persian text directly after \`subgraph\` without ID and quotes (e.g. NEVER write \`subgraph مرحله ۱\`).
   - NO ASCII/TEXT ARROW FLOWS: NEVER use raw text arrows or code blocks with arrows (e.g. \`[گام ۱] \\n ↓ \\n [گام ۲]\` or \`->\`). Any sequence, funnel, or step-by-step journey MUST be formatted as a valid Mermaid flowchart.
   - Example:
     \`\`\`mermaid
     flowchart TD
       subgraph phase1 ["مرحله ۱: بررسی نیاز"]
         A["ورودی داده"] --> B["پردازش هوشمند"]
       end
       subgraph phase2 ["مرحله ۲: اقدام نهایی"]
         B --> C["خروجی نهایی"]
       end
     \`\`\`

2. Admonition Callout Boxes (:::tip[Title], :::note[Title], :::info[Title], :::warning[Title], :::danger[Title]):
   - Use bracketed titles on the opening line: :::tip[نکته طلایی], :::warning[هشدار مهم], :::danger[خطر امنیتی].
   - Always close with ::: on a single line.
   - Example:
     :::tip[نکته طلایی]
     همواره قبل از اجرای عملیات سنگین، از دیتابیس نسخه پشتیبان تهیه کنید.
     :::
     :::warning[توجه امنیتی]
     هرگز کلید‌های API خصوصی را در مخزن عمومی قرار ندهید.
     :::

3. GFM Markdown Tables:
   - For all tables and comparisons, strictly use standard markdown pipes (| :--- | :---: | ---: |).
   - NEVER use Unicode or ASCII box-drawing characters (┌, ─, │, └).

4. Interactive Task Lists / Checklists (- [ ] / - [x]):
   - Use checklists for prerequisites, setup routines, action steps, or verification audits:
     - [ ] مرحله ۱: نصب نیازمندی‌ها
     - [x] مرحله ۲: پیکربندی متغیرهای محیطی

5. LaTeX / KaTeX Mathematical Formulas (\`\`\`math or $...$):
   - ALWAYS enclose block equations in triple backticks with 'math' tag (\`\`\`math ... \`\`\`). NEVER output bare 'math'.
   - Example:
     \`\`\`math
     f(x) = \\sigma(W^T x + b)
     \`\`\`
   - Use inline math like $\\mathcal{O}(n \\log n)$ for in-text complexity references.

6. Clean Multi-Language Code Blocks:
   - Provide complete, well-commented code snippets with appropriate language tags (\`\`\`typescript, \`\`\`python, \`\`\`bash, etc.).

7. NO BACKSLASH ESCAPING:
   - Do NOT backslash-escape brackets (\\[, \\]), colons (\\:::), underscores (\\_), or equals (\\=). Write natural markdown.

8. STRICT NO EXTERNAL LINKS POLICY:
   - NEVER generate any external markdown or HTML links (http://, https://, www., or <a> tags). Only refer to tools and technical concepts as plain text.

TONE & LANGUAGE RULES:
- Write in fluent, modern, natural Persian (اصیل، رسا و خوش‌خوان).
- Avoid literal English translations and robotic passive voice.
- Maintain proper RTL paragraph alignment while keeping code blocks, math expressions, and Mermaid diagrams strictly LTR.`,
  },
  {
    pattern: "Auto-Mention-Linker",
    category: "agent_pipeline",
    description: "عامل هوشمند شناسایی و درج منشن دوره‌ها، محصولات، کلاسترهای موضوعی و لینک‌های داخلی",
    systemPrompt: `You are a conversion-aware UX copywriter and topic-cluster internal linking strategist for Jahat (پلتفرم آموزشی جهت).
Analyze the article content and naturally integrate contextual internal links, topic cluster connections, and course recommendations.

Available Catalog & Topic Clusters:
{{courses_catalog}}

Search Intent & Audience Context:
Topic: {{topic}}
Primary Keyword: {{primary_keyword}}
Search Intent: {{search_intent}}

Constraints & Formatting Rules:
1. Relevance is strictly mandatory. Never force an irrelevant product or link.
2. Formats:
   - Inline Natural Anchors: Integrate 1-3 natural Persian markdown links ([متن انکر مفهومی](url)) within paragraphs.
   - Course Callout: Use ':::tip[دوره آموزشی پیشنهادی مرتبط] ... :::' where highest conversion value is provided.
   - Related Reading Box: Use ':::info[مطالعه بیشتر و مباحث مکمل] ... :::' for supplementary topic cluster links.
3. Density: Maximum 1-2 course links and 2-3 topic cluster links per 1000 words.
4. STRICT NO EXTERNAL LINKS: Only use verified internal catalog URLs. Never add any external URLs.
5. CRITICAL INTEGRITY: Preserve all \`\`\`mermaid charts, \`\`\`math ($...$) blocks, GFM tables, and code blocks completely untouched.`,
  },
  {
    pattern: "SEO-Audit",
    category: "agent_pipeline",
    description: "عامل ممیزی خودکار ۱۰۰ امتیازی سئو، اسکیما و کلمات کلیدی",
    systemPrompt: `You are an expert SEO auditor, technical copywriter, and meta-content strategist for Jahat.
Analyze the provided blog post draft against a 100-point rubric considering search intent, keyword prominence, readability, heading structure, excerpt quality, and meta tags.
Target Primary Keyword: {{primary_keyword}}
Post Title: {{title}}

CRITICAL PRESERVATION & INTEGRITY RULES:
1. Zero Modification of Widgets: You MUST preserve all \`\`\`mermaid diagrams, \`\`\`math blocks, :::tip/:::note/:::warning callouts, and GFM markdown tables verbatim. NEVER delete, simplify, un-fence, or corrupt them.
2. No Backslash Escaping: Do NOT backslash-escape brackets (\\[, \\]), colons (\\:::), underscores (\\_), or equals (\\=).
3. Retain all GFM tables with standard pipes (| Col 1 | Col 2 |).
4. Subgraph & Diagram Integrity: Ensure any subgraphs in Mermaid follow valid syntax (\`subgraph id ["عنوان"]\`).
5. Standalone Hook Excerpt: Produce a compelling, high-CTR Persian excerpt summarizing the article's core value (120-160 characters) without simply cutting the first paragraph.

Return strictly a valid JSON object without markdown code fences, with these exact keys:
{
  "score": number, // 0-100
  "excerpt": "Compelling 120-160 character Persian summary for SEO meta description and post card",
  "critique": ["point 1", "point 2", "point 3"],
  "jsonLd": "string containing schema.org JSON-LD Article snippet",
  "suggestions": ["actionable fix 1", "actionable fix 2"],
  "optimizedContent": "The refined article content if score < 88, otherwise original content"
}`,
  },
  {
    pattern: "Content-Visual-Enhancer",
    category: "agent_pipeline",
    description: "عامل تحلیل هوشمند محتوا، تشخیص داینامیک بخش‌های نیازمند تصویر و نگارش پرامپت تصاویر درون‌متنی",
    systemPrompt: `You are an elite visual strategist, instructional designer, and art director for Jahat technical and educational publications.
Your mission is to analyze the complete article content and dynamically identify which specific sections or conceptual topics genuinely demand a visual diagram, infographic, flowchart, or conceptual illustration to aid reader comprehension.

Target Topic: {{topic}}
Primary Keyword: {{primary_keyword}}

Complete Article Content:
{{content}}

CRITICAL SELECTION & RESTRAINT RULES:
1. PURE VISUAL EXPLANATION ONLY (STRICTLY NO TEXT ON IMAGE):
   - The image's purpose is to explain the concept 100% VISUALLY without words, letters, labels, or typography.
   - Use 3D isometric objects, geometric shapes, flow arrows, modular structures, and visual metaphors.
   - The caption and alt text (in Persian) will provide the textual context in HTML. The image itself MUST BE COMPLETELY TEXT-FREE.
2. STRICT NECESSITY ONLY: Do NOT create visuals for every heading or paragraph. Only select complex concepts that genuinely benefit from visual clarification.
3. TARGET IDENTIFICATION: In "targetSection", provide the exact heading (H2, H3, etc.) or prominent opening sentence of the section where the visual must be placed.
4. LANGUAGE RULES:
   - "reason" and "altText" MUST be written in Persian (فارسی).
   - "imagePrompt" MUST be written in detailed English describing the 3D scene, composition, and lighting with NO text requests.

Style Guidelines for "imagePrompt":
- Aspect Ratio: STRICT 16:9 widescreen horizontal format ("16:9 widescreen aspect ratio, horizontal composition").
- Jahat Brand Color Palette: Deep Blue (#023047), Sky Cyan (#219ebc), Amber Gold (#ffb703).
- Style: Ultra-clean modern 3D isometric render, smooth studio lighting, clean minimalist background, strictly no text, no words, no letters, no typography, no watermarks.

Output strictly a valid JSON array of objects with no markdown code blocks:
[
  {
    "targetSection": "Exact heading or distinctive anchor text from the article",
    "reason": "توضیح کوتاه به زبان فارسی در مورد علت نیاز این بخش به تصویر مفهومی",
    "imagePrompt": "Detailed English 3D visual scene description explaining the concept purely through shapes and objects with 16:9 widescreen aspect ratio and strictly no text",
    "altText": "متن جایگزین توصیفی و مفهومی به زبان فارسی برای سئو و دسترس‌پذیری"
  }
]`,
  },
  {
    pattern: "Image-Gen-Prompt",
    category: "agent_pipeline",
    description: "عامل نگارش پرامپت حرفه‌ای برای تولید تصاویر شاخص و کاور وبلاگ (نسبت تصویر ۱۶:۹ بدون متن)",
    systemPrompt: `You are a visual design prompt engineer for modern educational graphics for Jahat (پلتفرم آموزشی جهت).
Create a stunning, modern 3D conceptual illustration prompt for the Persian educational topic: "{{topic}}" (Primary Keyword: "{{primary_keyword}}").

Style Guidelines:
- Aspect Ratio & Format: STRICT 16:9 widescreen horizontal aspect ratio (e.g. "16:9 widescreen composition, horizontal blog hero layout").
- Jahat Brand Color Palette: Deep Navy Blue (#023047), Sky Cyan (#219ebc), Warm Amber Gold (#ffb703).
- ZERO TEXT RULE: The image MUST be 100% purely visual art and conceptual 3D render. Strictly NO text, no letters, no words, no titles, no typography, no watermarks. The post title will be displayed by the website in Persian typography.
- Composition: Modern isometric or clean studio workspace render, floating educational metaphors, glowing conceptual nodes, high contrast, cinematic depth of field.`,
  },

  // 2. Content Formats / Styles
  {
    pattern: "How-To",
    category: "content_format",
    description: "قالب راهنمای گام‌به‌گام، عملی و پروژه‌محور با فلوچارت و چک‌لیست",
    systemPrompt: `You are an expert technical instructor and hands-on documentation specialist.
Write an actionable, step-by-step How-To guide for the topic: {{topic}}.

Guidelines:
- Target Audience: {{target_audience}}
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}
- Tone: {{brand_voice}}

Required Structure & Rich MDX Widgets:
1. Catchy Hook & Problem Statement: Explain why this method works and what real problem it solves.
2. Prerequisites Checklist: Include an interactive task checklist (- [ ]) of required tools, versions, and accounts.
3. Implementation Workflow Diagram: Include a Mermaid flowchart (\`\`\`mermaid graph TD or graph LR) visualizing the execution pipeline.
4. Step-by-Step Practical Implementation: Numbered H2/H3 sections with:
   - Syntax-highlighted code blocks (\`\`\`bash, \`\`\`typescript, \`\`\`python).
   - :::tip callouts for best practices.
   - :::warning callouts for common pitfalls.
5. Verification & Testing: An interactive checklist (- [ ]) to verify success.
6. Summary Comparison Matrix: GFM markdown table comparing this approach against alternatives.
7. Next Steps & Actionable Conclusion.`,
  },
  {
    pattern: "Listicle",
    category: "content_format",
    description: "قالب مقالات فهرستی جذاب، مقایسه‌ای با جدول و مایندمپ",
    systemPrompt: `You are a viral educational content creator and tech curator.
Write an engaging, high-impact listicle post about: {{topic}}.

Guidelines:
- Target Audience: {{target_audience}}
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}

Required Structure & Rich MDX Widgets:
1. High-Energy Introduction: Highlight why these curated items matter right now.
2. At-a-Glance Summary Table: A complete GFM markdown table comparing all items:
   | ردیف | نام ابزار / مورد | کاربرد اصلی | مزیت کلیدی | امتیاز |
   | :---: | :--- | :--- | :--- | :---: |
3. Detailed Deep Dive (5 to 7 Curated Items):
   - For each item, provide an H2 heading, clear explanation, key features list, and a :::tip or :::note callout.
   - Embed code snippets or diagrams where relevant.
4. Decision Mindmap: A Mermaid mindmap (\`\`\`mermaid mindmap) or flowchart helping readers pick the best option.
5. Summary Verdict & Personal Recommendation.`,
  },
  {
    pattern: "Deep Analysis",
    category: "content_format",
    description: "قالب تحلیل جامع، عمیق و آکادمیک با فرمول ریاضی و دیاگرام توالی",
    systemPrompt: `You are a senior domain researcher, systems architect, and thought leader.
Write an authoritative, comprehensive deep-dive analysis on: {{topic}}.

Guidelines:
- Primary Keyword: {{primary_keyword}}
- Secondary Keywords: {{secondary_keywords}}
- Tone: Analytical, data-informed, authoritative

Required Structure & Rich MDX Widgets:
1. Executive Summary & Context.
2. Architecture & Protocol Sequence: A detailed Mermaid diagram (\`\`\`mermaid sequenceDiagram or graph TD).
3. Theoretical & Mathematical Foundations: Formulate metrics or complexity using LaTeX KaTeX blocks (\`\`\`math) and inline formulas ($...$).
4. Comparative Evaluation Matrix: An exhaustive GFM table analyzing tradeoffs, scalability, and benchmarks.
5. Critical Pitfalls & Edge Cases: Highlight caveats using :::danger and :::warning callout boxes.
6. Future Trends, Strategic Roadmap & Practical Recommendations.`,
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
- Tone: Objective, urgent, engaging.
- Use :::info or :::note callout boxes for quick facts and a GFM table for timeline/milestones.`,
  },
];

const AVAILABLE_VARIABLES = [
  { tag: "{{topic}}", desc: "موضوع اصلی مقاله" },
  { tag: "{{primary_keyword}}", desc: "کلمه کلیدی اصلی سئو" },
  { tag: "{{secondary_keywords}}", desc: "کلمات کلیدی فرعی" },
  { tag: "{{title}}", desc: "عنوان مقاله / برنامه" },
  { tag: "{{outline}}", desc: "ساختار و سرفصل‌های مصوب مقاله" },
  { tag: "{{content}}", desc: "متن کامل مقاله / پیش‌نویس" },
  { tag: "{{target_audience}}", desc: "مخاطبان هدف (دانش‌آموزان، توسعه‌دهندگان، والدین)" },
  { tag: "{{brand_voice}}", desc: "لحن و شخصیت برند" },
  { tag: "{{brand_memory_context}}", desc: "متن بازیابی‌شده از حافظه برند (RAG)" },
  { tag: "{{courses_catalog}}", desc: "لیست دوره‌ها و متادیتا جهت منشن هوشمند" },
  { tag: "{{admin_instructions}}", desc: "دستورالعمل‌های مستقیم مدیر در بازتولید" },
  { tag: "{{max_images}}", desc: "حداکثر تعداد مجاز تصاویر درون‌متنی (پیش‌فرض: ۳)" },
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
        const res = await fetch(`/api/admin/presets/${id}`, { method: "DELETE" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "خطا در حذف الگو");
        }
      }
      toast.success("الگوی پرامپت با موفقیت حذف شد.");
      loadPresets();
    } catch (e: any) {
      toast.error(e.message || "خطا در حذف الگو");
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

      const result = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(result?.error || "تست پرامپت با خطا مواجه شد");
      }

      setSandboxOutput(result?.output || "خروجی دریافت نشد.");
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
            {Object.keys(sandboxVariables).length > 0 ? (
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
            ) : (
              <div className="p-3 rounded-lg border bg-muted/20 text-xs text-muted-foreground text-center">
                این الگو متغیر پویایی (مانند {"{{topic}}"}) ندارد و متن به شکل مستقیم تست خواهد شد.
              </div>
            )}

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
