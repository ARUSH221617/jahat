# معماری و جریان عامل هوشمند وبلاگ و سیستم منشن خودکار (AI Agent Blog Auto-Mention Flow)

این سند تشریح‌کننده جریان کاری، معماری و الگوریتم‌های سیستم تولید محتوای خودکار وبلاگ، ارزیابی سئو، غنی‌سازی بصری داینامیک بخش‌ها (Content Visual Enhancer)، آموزش ویجت‌های غنی MDX (نمودارهای Mermaid، جداول GFM، فرمول‌های ریاضی KaTeX، باکس‌های کال‌اوت Admonitions و چک‌لیست‌ها)، ارجاع هوشمند محصولات/دوره‌ها (Auto-Mention / Internal Linking) و یکپارچگی با حافظه برند (Brand Memory RAG) در پلتفرم **جهت (Jahat)** است.

---

## ۱. نمای کلی و معماری سیستم (High-Level Architecture)

سیستم وبلاگ هوشمند جهت بر پایه یک خط لوله چندمرحله‌ای (Multi-Stage Autonomous Agent Pipeline) با نظارت و تایید نهایی انسان (Human-in-the-Loop Approval) طراحی شده است.

```mermaid
flowchart TD
    A[CRON Scheduler / Admin Trigger] --> B[1. Agentic Planner & Research]
    B --> C[2. Outline Generator]
    C --> D[3. Content Expansion Agent + Rich MDX Widgets]
    D --> E[4. Brand Memory RAG Context Injection]
    E --> F[5. Auto-Mention & Internal Linking Agent]
    F --> G[6. SEO Audit & Iterative Refinement Loop]
    G --> H[7. Dynamic Content Visual Enhancer Agent]
    H --> I[8. Hero Image Generation Agent]
    I --> J[9. CMS Action Review Queue - PostAction PENDING]
    J --> K{Admin Review}
    K -- Approve --> L[Live Blog Published & Indexed]
    K -- Reject / Edit --> M[Draft Modification or Rejection]
```

---

## ۲. خط لوله چند مرحله‌ای تولید محتوا (Multi-Stage Agent Pipeline)

### مرحله ۱: برنامه‌ریزی تقویم سردبیری (Editorial Planner Agent)
- **مدل پیش‌فرض:** `ag/gemini-3.7-flash-medium` (تنظیم‌شده در `ModelRoutingConfig` برای تسک `agentic_planner`).
- **وظیفه:** بررسی روندهای آموزشی، کلمات کلیدی هدف و تولید عناوین ۷ روزه تقویم محتوایی (`ScheduledPost`).
- **ورودی:** تاریخ جاری، حوزه‌های آموزشی پلتفرم جهت (مهارت‌های فردی، تحصیلی، برنامه‌نویسی و غیره).
- **خروجی:** ساختار JSON شامل `title`، `topic`، `primaryKeyword`.

### مرحله ۲: ایجاد ساختار و سرفصل‌ها (Lightweight Outline Agent)
- **مدل پیش‌فرض:** `aval/deepseek-v4-flash` / `ag/gemini-3.7-flash-medium`.
- **وظیفه:** تفکیک موضوع به بخش‌های منطقی (مقدمه قلاب‌دار، بدنه گام‌به‌گام، مثال‌های کاربردی، پرسش‌های متداول، نتیجه‌گیری و دعوت به اقدام).
- **الگوهای پرامپت:** استفاده از الگوهای ثبت‌شده در `PromptPreset` (مانند `How-To`, `Listicle`, `Deep-Dive`).

### مرحله ۳: گسترش محتوا و ویجت‌های غنی MDX (Content Expansion & Rich Widgets)
- **مدل پیش‌فرض:** `ag/gemini-3.1-pro` / `aval/deepseek-v4-flash`.
- **وظیفه:** تولید متن جامع، جذاب و فارسی روان به همراه استفاده فعال از **نمودارهای Mermaid، جداول مقایسه‌ای GFM، فرمول‌های ریاضی KaTeX، باکس‌های کال‌اوت Admonition و چک‌لیست‌های تعاملی**.
- **تزریق حافظه برند (`BrandMemory`):** بازیابی اصول لحن، کلمات ترجیحی و قوانین برندینگ تعریف‌شده در پایگاه‌داده جهت و تزریق به پرامپت سیستم.

---

## ۳. سیستم منشن خودکار و لینک‌دهی داخلی (Auto-Mention & Smart Internal Linking)

یکی از مهم‌ترین وظایف عامل هوشمند، ارجاع طبیعی و مرتبط مخاطب به دوره‌ها (`Course`)، محصولات (`Product`)، مقالات مکمل و ابزارهای مرتبط در پلتفرم جهت است.

```mermaid
sequenceDiagram
    autonumber
    participant Agent as Content Expansion Agent
    participant DB as Jahat Database
    participant Mention as Auto-Mention Engine
    participant RAG as Vector Recall (pgvector)
    
    Agent->>Mention: Raw Generated Article Text & Keywords
    Mention->>DB: Fetch Active Courses, Products & Published Posts
    Mention->>RAG: Semantic Similarity Match (Course Description vs Paragraphs)
    RAG-->>Mention: Relevant Entity Candidates & Target URLs
    Mention->>Mention: Apply Anchor Text Rules & Density Limits
    Mention-->>Agent: Enhanced HTML/Markdown with Contextual Mentions
```

### الگوریتم و قوانین منشن خودکار (Auto-Mention Rules)

1. **ارزیابی شباهت معنایی (Semantic Relevance Match):**
   - تطبیق کلمات کلیدی متن با نام و تگ‌های دوره‌ها (`Course`) و محصولات (`Product`).
   - استخراج انکرتکست‌های طبیعی (Contextual Anchors) به جای لینک‌های مستقیم و اسپم‌گونه.

2. **کنترل تراکم لینک (Link Density & Placement Constraints):**
   - حداکثر **۱ الی ۲ منشن دوره یا محصول** در هر ۱۰۰۰ کلمه.
   - حداقل فاصله ۲۰۰ کلمه‌ای بین دو ارجاع تجاری/دوره‌ای.
   - درج **کارت محصول/دوره پیشنهادی (Course Callout Card)** در انتهای مقاله یا بخش مرتبط:
     ```html
     <div class="jahat-course-mention-card" data-course-id="cuid..." data-slug="python-advanced">
       <span class="badge">دوره پیشنهادی مرتبط</span>
       <h4>دوره جامع پایتون برای هوش مصنوعی</h4>
       <p>برای پیاده‌سازی گام‌به‌گام این پروژه، مشاهده سرفصل‌های دوره پیشنهاد می‌شود.</p>
       <a href="/courses/python-advanced" class="btn-mention">مشاهده دوره</a>
     </div>
     ```

3. **لینک‌دهی به مقالات مرتبط (Cross-Article Linking):**
   - شناسایی تاپیک‌های پوشش‌داده‌شده در سایر پست‌های منتشرشده و افزودن لینک داخلی با ویژگی `rel="dofollow"`.

---

## ۴. حلقه بهینه‌سازی و ممیزی سئو (Iterative SEO Audit Loop)

عامل ممیزی سئو (`seo_audit`) متن نهایی را در یک حلقه خودکار بررسی و ارزیابی می‌کند:

```mermaid
flowchart LR
    A[Draft Article] --> B[SEO Evaluation Rubric]
    B --> C{SEO Score >= 88?}
    C -- Yes --> D[Generate JSON-LD Schema & Pass]
    C -- No --> E[Critique & Rewrite Suggestions]
    E --> F[Refine Content Iteration <= 3]
    F --> B
```

- **معیارهای ارزیابی ۱۰۰ امتیازی:**
  1. خوانایی و روان بودن متن فارسی (Readability).
  2. توزیع و چگالی کلمات کلیدی LSI و کلمه کلیدی اصلی (Keyword Density).
  3. ساختار هدینگ‌ها (`H1`, `H2`, `H3`).
  4. نگارش چکیده مستقل، جذاب و گیرا (AI-Generated Hook Excerpt ۱۲۰ الی ۱۶۰ کاراکتری) به جای برش مکانیکی متن.
  5. ساخت متادیتا و اسکیما (`JSON-LD Article / FAQPage`).
- **شرط قبولی:** رسیدن به امتیاز $\ge 88$ یا حداکثر ۳ تکرار بهینه‌سازی.

---

## ۵. عامل تشخیص داینامیک و تقویت بصری محتوا (Dynamic Content Visual Enhancer Agent)

پس از تصویب سئو، عامل **Content Visual Enhancer** کل محتوای مقاله را پردازش کرده و به صورت **کاملاً داینامیک و هوشمند** بخش‌هایی را که حقیقتاً نیاز به تصویر، نمودار معماری، فلوچارت یا اینفوگرافیک دارند شناسایی می‌کند. این عامل محدود به هدینگ‌های H2 نیست و ساختار هر بخش یا پاراگراف را ارزیابی می‌کند.

```mermaid
sequenceDiagram
    autonumber
    participant Planner as Pipeline Orchestrator
    participant CVE as Dynamic Visual Enhancer Agent
    participant Preset as PromptPreset (Content-Visual-Enhancer)
    participant LLM as Router (content_visual_enhancer)
    participant ImgGen as Task Router (image_gen / 9Router)
    participant Content as Article Body

    Planner->>CVE: Full Refined Content, Topic & Primary Keyword
    CVE->>Preset: Fetch Custom Prompt Template
    CVE->>LLM: Analyze Content & Detect Sections that NEED Visuals (Strict Necessity)
    LLM-->>CVE: JSON Array of Target Sections & Prompts
    loop For Each Section Requiring Visual
        CVE->>ImgGen: Generate Technical Diagram / 3D Render
        ImgGen-->>CVE: Persistent S3 Image URL
        CVE->>Content: Inject <figure> Below Target Section / Heading
    end
    CVE-->>Planner: Enriched Article Content
```

---

## ۶. راهنمای جامع ویجت‌های غنی و تعاملی MDX (Rich MDX Widgets Guide)

سیستم رندرینگ و ویرایشگر پیشرفته وبلاگ جهت (`MDXRenderer.tsx` و `initialized-mdx-editor.tsx`) از ویجت‌های غنی و استانداردهای پیشرفته زیر به صورت بومی پشتیبانی می‌کند. عامل‌های تولید محتوا موظفند این سینتکس‌ها را در مقالات به کار گیرند:

### ۱. نمودارهای تعاملی Mermaid (` ```mermaid `)
برای نمایش معماری‌ها، خطوط لوله، فلوچارت‌ها، مسیرهای تبدیل و نمودارهای توالی:
- **قاعده ساب‌گراف‌ها:** زیرگراف‌ها باید دارای شناسه انگلیسی و عنوان داخل براکت کوتیشن باشند (`subgraph sub1 ["عنوان فارسی"]`). هرگز نام فارسی را بدون شناسه و کوتیشن ننویسید.
- **ممنوعیت فلش‌های متنی:** هرگز از متن خام یا بلوک کد با فلش‌های متنی (`[گام ۱] \n ↓ \n [گام ۲]`) استفاده نکنید؛ تمام مسیرها باید الزاماً فلوچارت معتبر Mermaid باشند.

````markdown
```mermaid
flowchart TD
  subgraph step1 ["مرحله ۱: ارزیابی"]
    A["شروع فرآیند"] --> B{"آیا داده‌ها معتبر هستند؟"}
  end
  subgraph step2 ["مرحله ۲: پردازش"]
    B -->|بله| C["پردازش و تحلیل"]
    B -->|خیر| D["مدیریت خطا و هشدار"]
  end
  C --> E["خروجی نهایی"]
```
````

### ۲. باکس‌های کال‌اوت و اعلامیه‌ها (Admonitions Directives)
برای جلب توجه خواننده به نکات کلیدی، هشدارها یا تجارب تخصصی:
```markdown
:::tip[نکته طلایی]
همواره پیش از اعمال تغییرات بزرگ روی ساختار پایگاه داده، از داده‌های فعال نسخه پشتیبان تهیه کنید.
:::

:::warning[هشدار مهم]
نادیده گرفتن استانداردهای سئو فنی می‌تواند موجب افت شدید ترافیک ارگانیک شود.
:::

:::danger[خطر امنیتی]
هرگز کلیدهای خصوصی دسترسی به درگاه پرداخت را در سمت فرانت‌اند قرار ندهید.
:::
```

### ۳. جداول استاندارد مارک‌داون (GFM Tables)
برای مقایسه‌ها، مشخصات فنی و ماتریس تصمیم‌گیری:
```markdown
| معیار ارزیابی | روش سنتی | روش مبتنی بر عامل هوشمند |
| :--- | :---: | ---: |
| زمان آماده‌سازی مقاله | ۴ ساعت | کمتر از ۶۰ ثانیه |
| ممیزی خودکار سئو | دستی | ۱۰۰ امتیازی خودکار |
| یکپارچگی با حافظه برند | وابسته به فرد | پایگاه‌داده RAG |
```

### ۴. چک‌لیست‌ها و تسک‌های تعاملی (Interactive Task Lists)
برای پیش‌نیازها و گام‌های اجرایی:
```markdown
- [x] مرحله اول: پیکربندی و راه‌اندازی متغیرهای محیطی
- [ ] مرحله دوم: اجرای مایگریشن‌های اولیه دیتابیس
- [ ] مرحله سوم: تست اندپوینت‌های تولید محتوا
```

### ۵. فرمول‌های ریاضی و محاسباتی KaTeX (` ```math ` یا `$ ... $`)
برای فرمول‌ها و پیچیدگی‌های الگوریتمی:
````markdown
```math
f(x) = \sum_{i=1}^{n} \frac{w_i \cdot x_i}{\sqrt{1 + \lambda^2}}
```
````
فرمول‌های درون‌خطی مانند $\mathcal{O}(n \log n)$ یا $\Delta E = h \cdot \nu$.

### ۶. بلوک‌های کد با هایلایت چندزبانه
````markdown
```typescript
interface BlogPostProps {
  title: string;
  slug: string;
  seoScore: number;
}
```
````

---

### ۷. ماژول تاب‌آوری و نرمال‌سازی مارک‌داون (Markdown Normalizer & Resilience Pipeline)

برای تضمین رندر بی‌نقص و بدون خطای خروجی‌های هوش مصنوعی، یک موتور پیش‌پردازشگر چندلایه (`src/lib/markdown/normalize-markdown.ts`) پیش از پردازش در `MDXRenderer.tsx` قرار گرفته است:

1. **ترمیم نمودارهای بدون فنس (Bare Mermaid Healer):** تبدیل کلمات کلیدی بدون بک‌تیک مانند `mermaid\ngraph TD...` به بلوک استاندارد ```` ```mermaid ... ``` ````.
2. **ترمیم و تصحیح هوشمند سینتکس Mermaid:** اصلاح خودکار زیرگراف‌های فارسی بدون شناسه یا کوتیشن (`subgraph مرحله ۱` $\rightarrow$ `subgraph sub_1 ["مرحله ۱"]`).
3. **تبدیل خودکار فلش‌های متنی به نمودار فلوچارت:** تبدیل زنجیره مراحل متنی یا کدهای دارای فلش‌های یونیکد (`[مرحله ۱] \n ↓ \n [مرحله ۲]`) به نمودارهای تعاملی `flowchart TD`.
4. **ترمیم معادلات ریاضی بدون فنس (Bare Math Healer):** تبدیل `math\n...` به ```` ```math ... ``` ````.
5. **تبدیل خودکار کال‌اوت‌های Admonition به HTML امن:** تبدیل `:::tip[عنوان] ... :::` به ساختار استاندارد با آیکون‌های رنگی و راست‌چین در فرانت‌اند.
6. **اصلاح انکودینگ و فرار کاراکترها (Anti-Escaping):** پاکسازی بک‌اسلش‌های ناخواسته قبل از کروشه‌ها (`\[`, `\]`) و خط‌زیر (`\_`).
7. **تبدیل جداول اسکی به GFM (ASCII Box to GFM Converter):** تبدیل جداول دارای کاراکترهای اسکی (`┌─...─┐`) به جداول استاندارد با پایپ (`| Col 1 | Col 2 |`).

---

## ۸. تولید تصویر شاخص (Hero Image Generation)

- **مدل:** `ag/gemini-3.1-flash-image` (یا سرویس تنظیم‌شده در `task-router`).
- تولید پرامپت تصویری بهینه برای کاور و تصویر اصلی مقاله بر اساس موضوع و عنوان مقاله.
- ذخیره‌سازی در فضای ابری (S3 / Cloudflare R2) و ثبت آدرس به عنوان کاور مقاله (`imageUrl`).

---

## ۹. صف بررسی و تایید مدیر (Human-in-the-Loop Review & PostAction)

برای حفظ بالاترین کیفیت و جلوگیری از انتشار اشتباه:
1. پست تولیدشده به صورت مستقیم منتشر **نمی‌شود**.
2. یک رکورد در جدول `PostAction` با وضعیت `PENDING` و نوع `CREATE` یا `EDIT` ثبت می‌گردد:
   ```prisma
   model PostAction {
     id        String   @id @default(cuid())
     postId    String?
     action    String   // "CREATE", "EDIT"
     data      Json     // title, slug, content, tags, mentions, seoScore, etc.
     status    String   @default("PENDING") // PENDING, APPROVED, REJECTED
     userId    String
     createdAt DateTime @default(now())
   }
   ```
3. در پنل ادمین (`/admin/blog/actions/[id]/review`):
   - مدیر می‌تواند متن تولیدی، ویجت‌های تعاملی، نمودارهای Mermaid، تصاویر درون‌متنی، تصویر شاخص، منشن‌های خودکار و امتیاز سئو را مشاهده و ویرایش کند.
   - با کلیک روی **تایید (Approve)**، رکورد اصلی در `Post` ذخیره و بلافاصله منتشر یا زمان‌بندی می‌شود.
   - با کلیک روی **رد (Reject)**، دلیل ثبت و درخواست رد می‌شود.

---

## ۱۰. ساختار جداول پایگاه‌داده مرتبط

| مدل | کاربرد |
| :--- | :--- |
| `Post` | مقالات رسمی و عمومی منتشرشده وبلاگ |
| `PostAction` | صف بررسی تغییرات و تولیدات هوش مصنوعی قبل از انتشار |
| `ScheduledPost` | تقویم محتوایی تولید خودکار هفتگی |
| `BrandMemory` | حافظه متنی و برداری لحن، کلمات و دستورالعمل‌های برند |
| `PromptPreset` | الگوهای پرامپت اختصاصی سازمانی برای فرمت‌ها و عامل‌های پایپ‌لاین |
| `ModelRoutingConfig` | تنظیمات توزیع هوشمند مدل‌های هوش مصنوعی بر اساس نوع تسک |
| `Course` / `Product` | موجودیت‌های هدف جهت منشن خودکار و لینک‌دهی داخلی |

---

## ۱۱. استودیو و سفارشی‌سازی پرامپت تمام عامل‌ها در پنل ادمین (Prompt Presets Studio Customization)

تمام مراحل و عامل‌های این حلقه هوشمند در بخش `/admin/presets` پنل مدیریت به طور ۱۰۰٪ قابل ویرایش، بازنویسی و آزمایش در محیط ایزوله (Sandbox) هستند.

```mermaid
flowchart LR
    subgraph Admin_Studio [Prompt Presets Studio /admin/presets]
        P1[Planner-Editorial]
        P2[Planner-Rebuild]
        P3[Outline-Generator]
        P4[Content-Expansion]
        P5[Auto-Mention-Linker]
        P6[SEO-Audit]
        P7[Content-Visual-Enhancer]
        P8[Image-Gen-Prompt]
    end
    
    subgraph Execution_Loop [Automated Pipeline Execution]
        E1[Weekly Calendar Generator]
        E2[Rebuild Scheduled Post]
        E3[Outline Construction]
        E4[Draft Expansion + MDX Widgets]
        E5[Smart Course Linking]
        E6[SEO Audit 100-Point Loop]
        E7[Dynamic Section Visual Enhancer]
        E8[Hero Image Generation]
    end
    
    P1 -.->|Compiles with variables| E1
    P2 -.->|Compiles with variables| E2
    P3 -.->|Compiles with variables| E3
    P4 -.->|Compiles with variables| E4
    P5 -.->|Compiles with variables| E5
    P6 -.->|Compiles with variables| E6
    P7 -.->|Compiles with variables| E7
    P8 -.->|Compiles with variables| E8
```

### جدول نگاشت و متغیرهای هر عامل در استودیو پرامپت

| نام الگوی عامل (Pattern) | دسته‌بندی | نقش و وظیفه عامل | متغیرهای داینامیک پشتیبانی‌شده |
| :--- | :--- | :--- | :--- |
| **`Planner-Editorial`** | `agent_pipeline` | استراتژیست تقویم هفتگی و استخراج تاپیک‌ها | `{{days_count}}`, `{{platform_focus}}`, `{{target_audience}}` |
| **`Planner-Rebuild`** | `agent_pipeline` | بازتولید و بهبود تاپیک بر اساس فیدبک ادمین | `{{title}}`, `{{topic}}`, `{{primary_keyword}}`, `{{admin_instructions}}` |
| **`Outline-Generator`** | `agent_pipeline` | معمار سرفصل‌ها و استراکچر مقاله | `{{topic}}`, `{{primary_keyword}}`, `{{target_audience}}`, `{{brand_voice}}` |
| **`Content-Expansion`** | `agent_pipeline` | نگارش متن تفصیلی مقاله با لحن برند و ویجت‌های MDX (نمودار، جدول، فرمول، کال‌اوت) | `{{outline}}`, `{{topic}}`, `{{primary_keyword}}`, `{{secondary_keywords}}`, `{{brand_voice}}`, `{{brand_memory_context}}` |
| **`Auto-Mention-Linker`** | `agent_pipeline` | منشن هوشمند دوره‌ها و لینک‌های داخلی | `{{courses_catalog}}`, `{{content}}` |
| **`SEO-Audit`** | `agent_pipeline` | ممیزی ۱۰۰ امتیازی سئو و اسکیما | `{{primary_keyword}}`, `{{title}}`, `{{content}}` |
| **`Content-Visual-Enhancer`** | `agent_pipeline` | تحلیل هوشمند کل متن، تشخیص داینامیک بخش‌های نیازمند تصویر و پرهیز از تصاویر اضافی | `{{content}}`, `{{topic}}`, `{{primary_keyword}}` |
| **`Image-Gen-Prompt`** | `agent_pipeline` | تولید پرامپت گرافیک و کاور وبلاگ | `{{topic}}`, `{{primary_keyword}}` |

---

## ۱۲. ماتریس مسیریابی مدل‌های هوش مصنوعی (AI Model Routing Matrix)

در بخش `/admin/settings/models` پنل ادمین، مدیر می‌تواند مدل‌های اصلی و مدل‌های پشتیبان (Fallback Models) را به تفکیک هر تسک تعیین کند:

| کلید تسک (`TaskType`) | نام تسک در پنل مدیریت | مدل پیش‌فرض |
| :--- | :--- | :--- |
| `agentic_planner` | تحقیق موضوعی و تقویم تولید محتوا | `ag/gemini-3.7-flash-medium` |
| `lightweight_outline` | تولید سرفصل و ساختار اولیه مقاله | `aval/deepseek-v4-flash` |
| `content_expansion` | نگارش عمیق و خلاقانه محتوای متنی با ویجت‌های MDX | `ag/gemini-3.1-pro` |
| `seo_audit` | ممیزی، آنالیز و بهینه‌سازی سئو قبل از انتشار | `ag/gemini-3.7-flash-medium` |
| `content_visual_enhancer` | عامل هوشمند تشخیص بخش‌های نیازمند تصویر و تولید تصاویر درون‌متنی | `ag/gemini-3.7-flash-medium` |
| `image_gen` | تولید تصویر شاخص با هوش مصنوعی | `ag/gemini-3.1-flash-image` |

---

## ۱۳. چک‌لیست پایش و معیارهای موفقیت (Success Metrics)

- [x] **زمان تولید خودکار:** میانگین کمتر از ۷۵ ثانیه برای کل خط لوله (شامل تولید متن، منشن، تصاویر درون‌متنی و تصویر شاخص).
- [x] **غنای بصری MDX:** تولید خودکار نمودارهای تعاملی Mermaid، جداول مقایسه‌ای، فرمول‌های ریاضی و کال‌اوت‌های آموزشی.
- [x] **سفارشی‌سازی ۱۰۰٪ پرامپت‌ها:** امکان تغییر تک‌تک پرامپت‌های سیستم در پنل ادمین بدون نیاز به تغییر کد.
- [x] **تشخیص هوشمندانه و باکیفیت:** تولید تصویر منحصراً برای بخش‌های نیازمند توضیح بصری و جلوگیری از ایجاد تصاویر دکوراتیو و غیرضروری.
- [x] **دقت منشن‌ها:** حداقل ۹۰٪ ارتباط موضوعی منشن‌های دوره‌ها با محتوای مقاله.
- [x] **امتیاز سئو اولیه:** حداقل ۸۸ از ۱۰۰ پس از گذر از حلقه بازبینی سئو.
- [x] **کنترل کامل مدیر:** امکان بازبینی با مقایسه تغییرات (Diff Viewer) پیش از انتشار نهایی.
