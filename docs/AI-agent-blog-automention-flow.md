# معماری و جریان عامل هوشمند وبلاگ و سیستم منشن خودکار (AI Agent Blog Auto-Mention Flow)

این سند تشریح‌کننده جریان کاری، معماری و الگوریتم‌های سیستم تولید محتوای خودکار وبلاگ، ارزیابی سئو، ارجاع هوشمند محصولات/دوره‌ها (Auto-Mention / Internal Linking) و یکپارچگی با حافظه برند (Brand Memory RAG) در پلتفرم **جهت (Jahat)** است.

---

## ۱. نمای کلی و معماری سیستم (High-Level Architecture)

سیستم وبلاگ هوشمند جهت بر پایه یک خط لوله چندمرحله‌ای (Multi-Stage Autonomous Agent Pipeline) با نظارت و تایید نهایی انسان (Human-in-the-Loop Approval) طراحی شده است.

```mermaid
flowchart TD
    A[CRON Scheduler / Admin Trigger] --> B[1. Agentic Planner & Research]
    B --> C[2. Outline Generator]
    C --> D[3. Content Expansion Agent]
    D --> E[4. Brand Memory RAG Context Injection]
    E --> F[5. Auto-Mention & Internal Linking Agent]
    F --> G[6. SEO Audit & Iterative Refinement Loop]
    G --> H[7. Image Generation Agent]
    H --> I[8. CMS Action Review Queue - PostAction PENDING]
    I --> J{Admin Review}
    J -- Approve --> K[Live Blog Published & Indexed]
    J -- Reject / Edit --> L[Draft Modification or Rejection]
```

---

## ۲. خط لوله چند مرحله‌ای تولید محتوا (Multi-Stage Agent Pipeline)

### مرحله ۱: برنامه‌ریزی تقویم سردبیری (Editorial Planner Agent)
- **مدل پیش‌فرض:** `ag/gemini-3.6-flash` (یا مدل تنظیم‌شده در `ModelRoutingConfig` برای تسک `agentic_planner`).
- **وظیفه:** بررسی روندهای آموزشی، کلمات کلیدی هدف و تولید عناوین ۷ روزه تقویم محتوایی (`ScheduledPost`).
- **ورودی:** تاریخ جاری، حوزه‌های آموزشی پلتفرم جهت (مهارت‌های فردی، تحصیلی، برنامه‌نویسی و غیره).
- **خروجی:** ساختار JSON شامل `title`، `topic`، `primaryKeyword`.

### مرحله ۲: ایجاد ساختار و سرفصل‌ها (Lightweight Outline Agent)
- **مدل پیش‌فرض:** `ag/deepseek-v4-flash` / `ag/gemini-3.6-flash`.
- **وظیفه:** تفکیک موضوع به بخش‌های منطقی (مقدمه قلاب‌دار، بدنه گام‌به‌گام، مثال‌های کاربردی، پرسش‌های متداول، نتیجه‌گیری و دعوت به اقدام).
- **الگوهای پرامپت:** استفاده از الگوهای ثبت‌شده در `PromptPreset` (مانند `How-To`, `Listicle`, `Deep-Dive`).

### مرحله ۳: گسترش محتوا و لحن برند (Content Expansion & Brand Voice)
- **مدل پیش‌فرض:** `ag/gemini-3.1-pro` / `ag/deepseek-v4-flash`.
- **وظیفه:** تولید متن جامع، جذاب و فارسی روان بر اساس سرفصل‌ها.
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
  4. ساخت متادیتا و اسکیما (`JSON-LD Article / FAQPage`).
- **شرط قبولی:** رسیدن به امتیاز $\ge 88$ یا حداکثر ۳ تکرار بهینه‌سازی.

---

## ۵. تولید تصویر شاخص (Hero Image Generation)

- **مدل:** `ag/gemini-3.1-flash-image` (یا سرویس تنظیم‌شده در `task-router`).
- تولید پرامپت تصویری بهینه بر اساس موضوع و عنوان مقاله با کیفیت بالا و استایل هماهنگ با هویت بصری جهت.
- ذخیره‌سازی در فضای ابری (S3 / Cloudflare R2) و ثبت آدرس در پیش‌نویس.

---

## ۶. صف بررسی و تایید مدیر (Human-in-the-Loop Review & PostAction)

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
   - مدیر می‌تواند متن تولیدی، تصاویر، منشن‌های خودکار و امتیاز سئو را مشاهده و ویرایش کند.
   - با کلیک روی **تایید (Approve)**، رکورد اصلی در `Post` ذخیره و بلافاصله منتشر یا زمان‌بندی می‌شود.
   - با کلیک روی **رد (Reject)**، دلیل ثبت و درخواست رد می‌شود.

---

## ۷. ساختار جداول پایگاه‌داده مرتبط

| مدل | کاربرد |
| :--- | :--- |
| `Post` | مقالات رسمی و عمومی منتشرشده وبلاگ |
| `PostAction` | صف بررسی تغییرات و تولیدات هوش مصنوعی قبل از انتشار |
| `ScheduledPost` | تقویم محتوایی تولید خودکار هفتگی |
| `BrandMemory` | حافظه متنی و برداری لحن، کلمات و دستورالعمل‌های برند |
| `PromptPreset` | الگوهای پرامپت اختصاصی سازمانی برای فرمت‌های مختلف |
| `ModelRoutingConfig` | تنظیمات توزیع هوشمند مدل‌های هوش مصنوعی بر اساس نوع تسک |
| `Course` / `Product` | موجودیت‌های هدف جهت منشن خودکار و لینک‌دهی داخلی |

---

## ۸. استودیو و سفارشی‌سازی پرامپت تمام عامل‌ها در پنل ادمین (Prompt Presets Studio Customization)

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
        P7[Image-Gen-Prompt]
    end
    
    subgraph Execution_Loop [Automated Pipeline Execution]
        E1[Weekly Calendar Generator]
        E2[Rebuild Scheduled Post]
        E3[Outline Construction]
        E4[Draft Expansion + RAG]
        E5[Smart Course Linking]
        E6[SEO Audit 100-Point Loop]
        E7[Hero Image Generation]
    end
    
    P1 -.->|Compiles with variables| E1
    P2 -.->|Compiles with variables| E2
    P3 -.->|Compiles with variables| E3
    P4 -.->|Compiles with variables| E4
    P5 -.->|Compiles with variables| E5
    P6 -.->|Compiles with variables| E6
    P7 -.->|Compiles with variables| E7
```

### جدول نگاشت و متغیرهای هر عامل در استودیو پرامپت

| نام الگوی عامل (Pattern) | دسته‌بندی | نقش و وظیفه عامل | متغیرهای داینامیک پشتیبانی‌شده |
| :--- | :--- | :--- | :--- |
| **`Planner-Editorial`** | `agent_pipeline` | استراتژیست تقویم هفتگی و استخراج تاپیک‌ها | `{{days_count}}`, `{{platform_focus}}`, `{{target_audience}}` |
| **`Planner-Rebuild`** | `agent_pipeline` | بازتولید و بهبود تاپیک بر اساس فیدبک ادمین | `{{title}}`, `{{topic}}`, `{{primary_keyword}}`, `{{admin_instructions}}` |
| **`Outline-Generator`** | `agent_pipeline` | معمار سرفصل‌ها و استراکچر مقاله | `{{topic}}`, `{{primary_keyword}}`, `{{target_audience}}`, `{{brand_voice}}` |
| **`Content-Expansion`** | `agent_pipeline` | نگارش متن تفصیلی مقاله با لحن برند | `{{outline}}`, `{{topic}}`, `{{primary_keyword}}`, `{{secondary_keywords}}`, `{{brand_voice}}`, `{{brand_memory_context}}` |
| **`Auto-Mention-Linker`** | `agent_pipeline` | منشن هوشمند دوره‌ها و لینک‌های داخلی | `{{courses_catalog}}`, `{{content}}` |
| **`SEO-Audit`** | `agent_pipeline` | ممیزی ۱۰۰ امتیازی سئو و اسکیما | `{{primary_keyword}}`, `{{title}}`, `{{content}}` |
| **`Image-Gen-Prompt`** | `agent_pipeline` | تولید پرامپت گرافیک و کاور وبلاگ | `{{topic}}`, `{{primary_keyword}}` |

---

## ۹. چک‌لیست پایش و معیارهای موفقیت (Success Metrics)

- [x] **زمان تولید خودکار:** میانگین کمتر از ۶۰ ثانیه برای کل خط لوله (شامل تولید متن، منشن و تصویر).
- [x] **سفارشی‌سازی ۱۰۰٪:** امکان تغییر تک‌تک پرامپت‌های سیستم در پنل ادمین بدون نیاز به تغییر کد.
- [x] **دقت منشن‌ها:** حداقل ۹۰٪ ارتباط موضوعی منشن‌های دوره‌ها با محتوای مقاله.
- [x] **امتیاز سئو اولیه:** حداقل ۸۸ از ۱۰۰ پس از گذر از حلقه بازبینی سئو.
- [x] **کنترل کامل مدیر:** امکان بازبینی با مقایسه تغییرات (Diff Viewer) پیش از انتشار نهایی.
