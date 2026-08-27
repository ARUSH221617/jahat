module.exports=[802841,a=>{"use strict";var b=a.i(69987),c=a.i(729077),d=a.i(326166),e=a.i(761647),f=a.i(154716),g=a.i(42217),h=a.i(207520),i=a.i(851847),j=a.i(899956);let k=(0,a.i(183979).default)("CodeXml",[["path",{d:"m18 16 4-4-4-4",key:"1inbqp"}],["path",{d:"m6 8-4 4 4 4",key:"15zrgr"}],["path",{d:"m14.5 4-5 16",key:"e7oirm"}]]);var l=a.i(785080),m=a.i(965555),n=a.i(690135),o=a.i(539524),p=a.i(928503),q=a.i(197463),r=a.i(592552),s=a.i(968177),t=a.i(227759),u=a.i(658547);let v=[{pattern:"Planner-Editorial",category:"agent_pipeline",description:"عامل استراتژیست محتوا و برنامه‌ریزی تقویم هفتگی مقالات",systemPrompt:`You are an expert content strategist and educational blog architect.
Generate a high-impact editorial calendar for the coming week.
Each post must target real search intent and connect with students or learners.

Available variables:
- Number of Days: {{days_count}}
- Platform Focus: {{platform_focus}}
- Target Audience: {{target_audience}}

Output strictly a JSON array of objects with keys: title, topic, primaryKeyword.`},{pattern:"Planner-Rebuild",category:"agent_pipeline",description:"عامل بازتولید و بهبود ایده یا عنوان مقاله زمان‌بندی‌شده",systemPrompt:`You are a senior content director specializing in editorial refinement.
Rebuild and enhance this editorial plan item for the Jahat educational platform.

Current title: {{title}}
Current topic: {{topic}}
Current primary keyword: {{primary_keyword}}
Admin Instructions: {{admin_instructions}}

Return strictly a single JSON object with keys: title, topic, primaryKeyword.`},{pattern:"Outline-Generator",category:"agent_pipeline",description:"عامل ایجاد سرفصل‌ها و ساختار منسجم مقاله قبل از نگارش",systemPrompt:`You are an instructional architect creating comprehensive blog post outlines.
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
5. Actionable Conclusion & CTA`},{pattern:"Content-Expansion",category:"agent_pipeline",description:"عامل نگارش متن کامل، جذاب و تعاملی مقاله با پشتیبانی از ویجت‌های غنی MDX",systemPrompt:`You are an elite Persian technical educator, instructional designer, and copywriter for Jahat.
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
- Maintain proper RTL paragraph alignment while keeping code blocks, math expressions, and Mermaid diagrams strictly LTR.`},{pattern:"Auto-Mention-Linker",category:"agent_pipeline",description:"عامل هوشمند شناسایی و درج منشن دوره‌ها، محصولات، کلاسترهای موضوعی و لینک‌های داخلی",systemPrompt:`You are a conversion-aware UX copywriter and topic-cluster internal linking strategist for Jahat (پلتفرم آموزشی جهت).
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
5. CRITICAL INTEGRITY: Preserve all \`\`\`mermaid charts, \`\`\`math ($...$) blocks, GFM tables, and code blocks completely untouched.`},{pattern:"SEO-Audit",category:"agent_pipeline",description:"عامل ممیزی خودکار ۱۰۰ امتیازی سئو، اسکیما و کلمات کلیدی",systemPrompt:`You are an expert SEO auditor, technical copywriter, and meta-content strategist for Jahat.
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
}`},{pattern:"Content-Visual-Enhancer",category:"agent_pipeline",description:"عامل تحلیل هوشمند محتوا، تشخیص داینامیک بخش‌های نیازمند تصویر و نگارش پرامپت تصاویر درون‌متنی",systemPrompt:`You are an elite visual strategist, instructional designer, and art director for Jahat technical and educational publications.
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
]`},{pattern:"Image-Gen-Prompt",category:"agent_pipeline",description:"عامل نگارش پرامپت حرفه‌ای برای تولید تصاویر شاخص و کاور وبلاگ (نسبت تصویر ۱۶:۹ بدون متن)",systemPrompt:`You are a visual design prompt engineer for modern educational graphics for Jahat (پلتفرم آموزشی جهت).
Create a stunning, modern 3D conceptual illustration prompt for the Persian educational topic: "{{topic}}" (Primary Keyword: "{{primary_keyword}}").

Style Guidelines:
- Aspect Ratio & Format: STRICT 16:9 widescreen horizontal aspect ratio (e.g. "16:9 widescreen composition, horizontal blog hero layout").
- Jahat Brand Color Palette: Deep Navy Blue (#023047), Sky Cyan (#219ebc), Warm Amber Gold (#ffb703).
- ZERO TEXT RULE: The image MUST be 100% purely visual art and conceptual 3D render. Strictly NO text, no letters, no words, no titles, no typography, no watermarks. The post title will be displayed by the website in Persian typography.
- Composition: Modern isometric or clean studio workspace render, floating educational metaphors, glowing conceptual nodes, high contrast, cinematic depth of field.`},{pattern:"How-To",category:"content_format",description:"قالب راهنمای گام‌به‌گام، عملی و پروژه‌محور با فلوچارت و چک‌لیست",systemPrompt:`You are an expert technical instructor and hands-on documentation specialist.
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
7. Next Steps & Actionable Conclusion.`},{pattern:"Listicle",category:"content_format",description:"قالب مقالات فهرستی جذاب، مقایسه‌ای با جدول و مایندمپ",systemPrompt:`You are a viral educational content creator and tech curator.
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
5. Summary Verdict & Personal Recommendation.`},{pattern:"Deep Analysis",category:"content_format",description:"قالب تحلیل جامع، عمیق و آکادمیک با فرمول ریاضی و دیاگرام توالی",systemPrompt:`You are a senior domain researcher, systems architect, and thought leader.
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
6. Future Trends, Strategic Roadmap & Practical Recommendations.`},{pattern:"News/Hot Topic",category:"content_format",description:"قالب پوشش اخبار و ترندهای روز آموزشی/تکنولوژی",systemPrompt:`You are a dynamic tech journalist.
Write an insightful news breakdown on the recent development: {{topic}}.

Guidelines:
- Primary Keyword: {{primary_keyword}}
- Key Insight: Explain why this matters right now.
- Tone: Objective, urgent, engaging.
- Use :::info or :::note callout boxes for quick facts and a GFM table for timeline/milestones.`}],w=[{tag:"{{topic}}",desc:"موضوع اصلی مقاله"},{tag:"{{primary_keyword}}",desc:"کلمه کلیدی اصلی سئو"},{tag:"{{secondary_keywords}}",desc:"کلمات کلیدی فرعی"},{tag:"{{title}}",desc:"عنوان مقاله / برنامه"},{tag:"{{outline}}",desc:"ساختار و سرفصل‌های مصوب مقاله"},{tag:"{{content}}",desc:"متن کامل مقاله / پیش‌نویس"},{tag:"{{target_audience}}",desc:"مخاطبان هدف (دانش‌آموزان، توسعه‌دهندگان، والدین)"},{tag:"{{brand_voice}}",desc:"لحن و شخصیت برند"},{tag:"{{brand_memory_context}}",desc:"متن بازیابی‌شده از حافظه برند (RAG)"},{tag:"{{courses_catalog}}",desc:"لیست دوره‌ها و متادیتا جهت منشن هوشمند"},{tag:"{{admin_instructions}}",desc:"دستورالعمل‌های مستقیم مدیر در بازتولید"},{tag:"{{max_images}}",desc:"حداکثر تعداد مجاز تصاویر درون‌متنی (پیش‌فرض: ۳)"},{tag:"{{word_count}}",desc:"تعداد کلمات هدف مقاله"}];a.s(["default",0,function(){let[a,x]=(0,c.useState)([]),[y,z]=(0,c.useState)("How-To"),[A,B]=(0,c.useState)(""),[C,D]=(0,c.useState)(!0),[E,F]=(0,c.useState)(!1),[G,H]=(0,c.useState)(!1),[I,J]=(0,c.useState)(""),[K,L]=(0,c.useState)(!1),[M,N]=(0,c.useState)({}),[O,P]=(0,c.useState)(!1),[Q,R]=(0,c.useState)(""),S=(0,c.useRef)(null),T=async()=>{D(!0);try{let a=await fetch("/api/admin/presets");if(!a.ok)throw Error("Failed to load presets");let b=await a.json(),c=new Map;v.forEach(a=>{c.set(a.pattern,{...a})}),Array.isArray(b)&&b.forEach(a=>{let b=c.get(a.pattern);c.set(a.pattern,{...b,...a,category:b?.category||"custom",description:b?.description||"الگوی سفارشی کاربر"})});let d=Array.from(c.values());x(d);let e=d.find(a=>a.pattern===y)||d[0];e&&(z(e.pattern),B(e.systemPrompt))}catch(a){d.toast.error(a.message||"Error loading presets"),x(v),B(v[0].systemPrompt)}finally{D(!1)}};(0,c.useEffect)(()=>{T()},[]);let U=b=>{z(b);let c=a.find(a=>a.pattern===b);if(c)B(c.systemPrompt);else{let a=v.find(a=>a.pattern===b);B(a?a.systemPrompt:"")}},V=async()=>{if(!y.trim()||!A.trim())return void d.toast.error("نام الگو و متن پرامپت نمی‌تواند خالی باشد.");F(!0);try{if(!(await fetch("/api/admin/presets",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pattern:y,systemPrompt:A})})).ok)throw Error("خطا در ذخیره‌سازی الگو");d.toast.success(`الگوی "${y}" با موفقیت ذخیره شد.`),T()}catch(a){d.toast.error(a.message||"ذخیره ناموفق بود")}finally{F(!1)}},W=async()=>{if(!I.trim())return;let b=I.trim();if(a.some(a=>a.pattern.toLowerCase()===b.toLowerCase()))return void d.toast.error("الگویی با این نام از قبل وجود دارد.");let c={pattern:b,systemPrompt:`You are an expert AI writer specialized in ${b}.

Write an article about: {{topic}}
Primary Keyword: {{primary_keyword}}`};F(!0);try{if(!(await fetch("/api/admin/presets",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)})).ok)throw Error("خطا در ایجاد الگو");d.toast.success(`الگوی جدید "${b}" ایجاد شد.`),H(!1),J(""),z(b),B(c.systemPrompt),T()}catch(a){d.toast.error(a.message||"خطا در ایجاد الگو")}finally{F(!1)}},X=async(a,b)=>{if(a||b)try{if(a){let b=await fetch(`/api/admin/presets/${a}`,{method:"DELETE"});if(!b.ok){let a=await b.json().catch(()=>({}));throw Error(a.error||"خطا در حذف الگو")}}d.toast.success("الگوی پرامپت با موفقیت حذف شد."),T()}catch(a){d.toast.error(a.message||"خطا در حذف الگو")}},Y=async()=>{P(!0),R("");try{let a=await fetch("/api/admin/presets/test",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:A,variables:M})}),b=await a.json().catch(()=>null);if(!a.ok)throw Error(b?.error||"تست پرامپت با خطا مواجه شد");R(b?.output||"خروجی دریافت نشد.")}catch(a){d.toast.error(a.message||"خطا در اجرای تست")}finally{P(!1)}};return(0,b.jsxs)("div",{className:"p-4 md:p-6 max-w-7xl mx-auto space-y-6",children:[(0,b.jsxs)("div",{className:"flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-neutral-900 p-6 rounded-xl border shadow-sm",children:[(0,b.jsxs)("div",{className:"flex items-center gap-3",children:[(0,b.jsx)("div",{className:"w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600 dark:bg-purple-950/50",children:(0,b.jsx)(e.FileCode2,{className:"w-6 h-6"})}),(0,b.jsxs)("div",{children:[(0,b.jsx)("h1",{className:"text-2xl font-bold tracking-tight",children:"استودیو الگوها و پرامپت‌ها (Prompt Pattern Studio)"}),(0,b.jsx)("p",{className:"text-sm text-muted-foreground mt-0.5",children:"طراحی، سفارشی‌سازی و تست پرامپت‌های ساختاریافته مورد استفاده در پلنر هوش مصنوعی"})]})]}),(0,b.jsxs)("div",{className:"flex items-center gap-2",children:[(0,b.jsxs)(o.Button,{variant:"outline",className:"gap-1.5 border-primary/30 text-primary",onClick:()=>{let a=A.match(/{{\s*([a-zA-Z0-9_-]+)\s*}}/g)||[],b={};a.forEach(a=>{let c=a.replace(/[{}]/g,"").trim();b[c]="topic"===c?"آموزش گیت هاب و ابزارهای CI/CD":"primary_keyword"===c?"آموزش گیت هاب":"target_audience"===c?"برنامه نویسان جونیور":"brand_voice"===c?"دوستانه و حرفه‌ای":"نمونه مقدار"}),N(b),R(""),L(!0)},children:[(0,b.jsx)(g.Play,{className:"w-4 h-4 text-emerald-500 fill-emerald-500"}),"تست زنده در محیط ایزوله (Sandbox)"]}),(0,b.jsxs)(o.Button,{onClick:V,loading:E,loadingText:"در حال ذخیره الگو...",className:"gap-1.5",children:[(0,b.jsx)(h.Save,{className:"w-4 h-4"}),"ذخیره تغییرات الگو"]})]})]}),(0,b.jsxs)("div",{className:"grid grid-cols-1 lg:grid-cols-12 gap-6",children:[(0,b.jsxs)("div",{className:"lg:col-span-4 space-y-4",children:[(0,b.jsxs)("div",{className:"flex items-center justify-between px-1",children:[(0,b.jsxs)("h3",{className:"text-sm font-semibold flex items-center gap-1.5 text-muted-foreground",children:[(0,b.jsx)(m.Layers,{className:"w-4 h-4"}),"الگوها و عامل‌های خط لوله"]}),(0,b.jsxs)(o.Button,{variant:"ghost",size:"sm",className:"h-7 text-xs gap-1",onClick:()=>H(!0),children:[(0,b.jsx)(f.Plus,{className:"w-3.5 h-3.5"}),"الگوی جدید"]})]}),(0,b.jsxs)("div",{className:"space-y-1.5",children:[(0,b.jsxs)("span",{className:"text-[11px] font-bold text-purple-600 dark:text-purple-400 px-1 uppercase tracking-wider flex items-center gap-1",children:[(0,b.jsx)(j.Sparkles,{className:"w-3 h-3"}),"عامل‌های هوشمند خط لوله (Pipeline Agents)"]}),a.filter(a=>"agent_pipeline"===a.category).map(a=>{let c=a.pattern===y;return(0,b.jsxs)("div",{onClick:()=>U(a.pattern),className:`p-2.5 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${c?"bg-purple-50/90 border-purple-400 dark:bg-purple-950/60 dark:border-purple-700 shadow-sm":"bg-white dark:bg-neutral-900 hover:bg-muted/50 border-neutral-200 dark:border-neutral-800"}`,children:[(0,b.jsxs)("div",{className:"space-y-0.5 min-w-0 pr-1",children:[(0,b.jsxs)("div",{className:"flex items-center gap-1.5",children:[(0,b.jsx)("span",{className:"text-xs font-bold truncate",children:a.pattern}),(0,b.jsx)(s.Badge,{variant:"outline",className:"text-[10px] py-0 px-1 font-normal bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border-purple-200",children:"Agent"})]}),a.description&&(0,b.jsx)("p",{className:"text-[11px] text-muted-foreground line-clamp-1",children:a.description})]}),a.id&&(0,b.jsx)(o.Button,{variant:"ghost",size:"sm",className:"h-6 w-6 p-0 text-muted-foreground hover:text-rose-500 shrink-0",onClick:b=>{b.stopPropagation(),X(a.id,a.pattern)},children:(0,b.jsx)(i.Trash2,{className:"w-3.5 h-3.5"})})]},a.pattern)})]}),(0,b.jsxs)("div",{className:"space-y-1.5 pt-2 border-t",children:[(0,b.jsxs)("span",{className:"text-[11px] font-bold text-muted-foreground px-1 uppercase tracking-wider flex items-center gap-1",children:[(0,b.jsx)(l.FileText,{className:"w-3 h-3"}),"قالب‌های نگارش محتوا (Formats & Custom)"]}),a.filter(a=>"agent_pipeline"!==a.category).map(a=>{let c=a.pattern===y;return(0,b.jsxs)("div",{onClick:()=>U(a.pattern),className:`p-2.5 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${c?"bg-purple-50/80 border-purple-300 dark:bg-purple-950/40 dark:border-purple-800 shadow-sm":"bg-white dark:bg-neutral-900 hover:bg-muted/50 border-neutral-200 dark:border-neutral-800"}`,children:[(0,b.jsxs)("div",{className:"space-y-0.5 min-w-0 pr-1",children:[(0,b.jsx)("span",{className:"text-xs font-bold block truncate",children:a.pattern}),(0,b.jsx)("p",{className:"text-[11px] text-muted-foreground line-clamp-1",children:a.description||a.systemPrompt.slice(0,40)+"..."})]}),a.id&&(0,b.jsx)(o.Button,{variant:"ghost",size:"sm",className:"h-6 w-6 p-0 text-muted-foreground hover:text-rose-500 shrink-0",onClick:b=>{b.stopPropagation(),X(a.id,a.pattern)},children:(0,b.jsx)(i.Trash2,{className:"w-3.5 h-3.5"})})]},a.pattern)})]})]}),(0,b.jsx)("div",{className:"lg:col-span-8 space-y-4",children:(0,b.jsxs)(r.Card,{className:"bg-white dark:bg-neutral-900",children:[(0,b.jsx)(r.CardHeader,{className:"pb-3 border-b",children:(0,b.jsxs)("div",{className:"flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2",children:[(0,b.jsxs)(r.CardTitle,{className:"text-base font-bold flex items-center gap-2",children:[(0,b.jsx)(k,{className:"w-4 h-4 text-purple-600"}),"ویرایشگر دستورالعمل: ",(0,b.jsx)(s.Badge,{variant:"secondary",children:y})]}),(0,b.jsxs)("div",{className:"text-xs text-muted-foreground font-mono",children:["طول متن: ",A.length," کاراکتر"]})]})}),(0,b.jsxs)(r.CardContent,{className:"p-4 space-y-4",children:[(0,b.jsxs)("div",{className:"space-y-1.5 bg-muted/40 p-3 rounded-lg border",children:[(0,b.jsx)("div",{className:"flex items-center justify-between",children:(0,b.jsxs)(u.Label,{className:"text-xs font-semibold flex items-center gap-1",children:[(0,b.jsx)(n.Wand2,{className:"w-3.5 h-3.5 text-purple-500"}),"متغیرهای داینامیک سیستم (کلیک کنید تا در موقعیت نشانگر درج شود):"]})}),(0,b.jsx)("div",{className:"flex flex-wrap gap-1.5 pt-1",children:w.map(a=>(0,b.jsx)(o.Button,{variant:"outline",size:"sm",className:"h-7 text-xs font-mono bg-white dark:bg-neutral-950 border-dashed hover:border-purple-500 hover:text-purple-600",onClick:()=>(a=>{let b=S.current;if(!b)return;let c=b.selectionStart,d=b.selectionEnd;B(A.substring(0,c)+a+A.substring(d)),setTimeout(()=>{b.focus(),b.setSelectionRange(c+a.length,c+a.length)},50)})(a.tag),title:a.desc,children:a.tag},a.tag))})]}),(0,b.jsx)("div",{className:"relative",children:(0,b.jsx)(q.Textarea,{ref:S,value:A,onChange:a=>B(a.target.value),placeholder:"متن پرامپت سیستم و قالب تولید محتوا را وارد کنید...",className:"font-mono text-xs leading-relaxed min-h-[420px] bg-neutral-50 dark:bg-neutral-950 border-2 focus-visible:ring-purple-500 p-4"})})]})]})})]}),(0,b.jsx)(t.Dialog,{open:G,onOpenChange:H,children:(0,b.jsxs)(t.DialogContent,{className:"sm:max-w-md",children:[(0,b.jsxs)(t.DialogHeader,{children:[(0,b.jsx)(t.DialogTitle,{children:"ایجاد الگوی محتوایی جدید"}),(0,b.jsx)(t.DialogDescription,{children:"نام قالب یا سبک تولید محتوای جدید را وارد کنید (مثلاً: Case Study, Comparison)."})]}),(0,b.jsxs)("div",{className:"py-2",children:[(0,b.jsx)(u.Label,{className:"text-xs font-semibold mb-1 block",children:"نام الگو (Pattern Name)"}),(0,b.jsx)(p.Input,{value:I,onChange:a=>J(a.target.value),placeholder:"مثلاً: Case Study"})]}),(0,b.jsxs)(t.DialogFooter,{children:[(0,b.jsx)(o.Button,{variant:"outline",onClick:()=>H(!1),disabled:E,children:"انصراف"}),(0,b.jsx)(o.Button,{onClick:W,loading:E,loadingText:"در حال ایجاد الگو...",disabled:!I.trim(),children:"ایجاد الگو"})]})]})}),(0,b.jsx)(t.Dialog,{open:K,onOpenChange:L,children:(0,b.jsxs)(t.DialogContent,{className:"sm:max-w-3xl",children:[(0,b.jsxs)(t.DialogHeader,{children:[(0,b.jsxs)(t.DialogTitle,{className:"flex items-center gap-2",children:[(0,b.jsx)(g.Play,{className:"w-5 h-5 text-emerald-500 fill-emerald-500"}),"تست زنده پرامپت در محیط ایزوله هوش مصنوعی"]}),(0,b.jsx)(t.DialogDescription,{children:"مقادیر فرضی برای متغیرهای این الگو را تنظیم کرده و خروجی زنده مدل را مشاهده نمایید."})]}),(0,b.jsxs)("div",{className:"space-y-4 py-2",children:[Object.keys(M).length>0?(0,b.jsx)("div",{className:"grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/30 p-3 rounded-lg border max-h-48 overflow-y-auto",children:Object.keys(M).map(a=>(0,b.jsxs)("div",{className:"space-y-1",children:[(0,b.jsx)(u.Label,{className:"text-xs font-mono font-semibold",children:`{{${a}}}`}),(0,b.jsx)(p.Input,{value:M[a],onChange:b=>N(c=>({...c,[a]:b.target.value})),className:"h-8 text-xs bg-white dark:bg-neutral-950"})]},a))}):(0,b.jsxs)("div",{className:"p-3 rounded-lg border bg-muted/20 text-xs text-muted-foreground text-center",children:["این الگو متغیر پویایی (مانند ","{{topic}}",") ندارد و متن به شکل مستقیم تست خواهد شد."]}),(0,b.jsx)("div",{className:"flex justify-end",children:(0,b.jsxs)(o.Button,{onClick:Y,loading:O,loadingText:"در حال اجرای آزمایشی...",className:"gap-1.5",children:[(0,b.jsx)(j.Sparkles,{className:"w-4 h-4 text-amber-300"}),"اجرای آزمایشی پرامپت"]})}),Q&&(0,b.jsxs)("div",{className:"space-y-1.5",children:[(0,b.jsx)(u.Label,{className:"text-xs font-semibold text-muted-foreground",children:"خروجی تولید شده توسط مدل:"}),(0,b.jsx)("div",{className:"p-4 rounded-lg bg-neutral-900 text-neutral-100 font-mono text-xs leading-relaxed max-h-72 overflow-y-auto border whitespace-pre-wrap",children:Q})]})]}),(0,b.jsx)(t.DialogFooter,{children:(0,b.jsx)(o.Button,{variant:"outline",onClick:()=>L(!1),children:"بستن"})})]})})]})}],802841)}];

//# sourceMappingURL=apps_web_src_app_%28admin%29_admin_presets_page_tsx_177g84e._.js.map