# معماری و دیاگرام جریان فرآیند سیستم چندعاملی تولید خودکار وبلاگ (AI Multi-Agent Blog Flow)

پلتفرم آموزشی و مهارت‌محور **جهت (Jahat)** مجهز به یک سیستم خودکارسازی و تولید هوشمند محتوا بر پایه معماری **چندعاملی (Multi-Agent Orchestration)** است. این سیستم فرآیند ایده‌پردازی، تحقیق زنده در وب، اعتبارسنجی حقایق، نگارش تخصصی MDX، تولید المان‌های بصری سه‌بعدی ۱۶:۹، سئوی معنایی، لینک‌سازی هوشمند بدون خطای ۴۰۴ و مانیتورینگ بلادرنگ را با حفظ نظارت انسانی (**Human-in-the-Loop**) پیاده‌سازی می‌کند.

---

## ۱. نمای کلی معماری سیستم (High-Level Architecture)

سیستم از لایه‌های مجزا تشکیل شده است که هماهنگی بین آن‌ها توسط **Orchestrator** مرکزی، پایگاه داده **PostgreSQL (Prisma)**، پیام‌رسانی **Redis Pub/Sub** و صف‌های پردازشی **BullMQ** مدیریت می‌شود:

```mermaid
flowchart TD
    subgraph Trigger_Layer ["۱. لایه محرک‌ها و ورودی (Trigger Layer)"]
        CronWeekly["⏱️ Cron هفتگی (Weekly Planner)"]
        CronDaily["⏱️ Cron روزانه (Daily Publisher)"]
        CronRefresh["⏱️ Cron بازبینی کهنگی (Decay Detector)"]
        AdminManual["👤 پنل مدیریت (Admin UI Manual Run)"]
    end

    subgraph Intelligence_Planning ["۲. لایه تحلیل داده و برنامه‌ریزی هوشمند"]
        FeedbackEngine["📊 تحلیل عملکرد (Performance Feedback Engine)"]
        DatasetExemplars["📚 پایگاه الگوهای آموزشی جهت (Topic Dataset)"]
        PlannerAgent["🧠 عامل برنامه‌ریزی تحریریه (Editorial Planner)"]
    end

    subgraph Orchestrator_Core ["۳. هسته ارکستراتور و مدیریت وضعیت (Orchestrator Core)"]
        RunManager["⚙️ مدیر اجرا (Run Manager & State Machine)"]
        IdempotencyGuard["🛡️ محافظ پایداری و تکرارپذیری (Idempotency Engine)"]
        EventStreamer["📡 پخش‌کننده رویدادهای زنده (Redis Pub/Sub + SSE)"]
        TaskRouter["🔀 مسیریاب چندمدلی (Model Router & Cost Tracker)"]
    end

    subgraph Autonomous_Pipeline ["۴. خط لوله چندعاملی تولید مقاله (Autonomous Agentic Pipeline)"]
        StepIntent["۱. تحلیل روان‌شناختی قصد جستجو (Search Intent Analyzer)"]
        StepCannibal["۲. تشخیص هم‌پوشانی محتوا (Cannibalization Guard)"]
        StepResearch["۳. پژوهش عمیق و جمع‌آوری شواهد وب (Deep Research Agent)"]
        StepOutline["۴. طراحی نقشه راه یادگیری و سرفصل‌ها (Outline Architect)"]
        StepBrand["۵. بازیابی لحن و هویت برند جهت (Brand Memory RAG)"]
        StepExpansion["۶. نگارش جامع و فنی مقاله (Content Expansion Writer)"]
        StepFactCheck["۷. راستی‌آزمایی علمی گزاره‌ها (Fact-Check Verifier)"]
        StepKG["۸. استخراج موجودیت‌ها و گراف دانش (Knowledge Graph)"]
        StepSmartMention["۹. لینک‌سازی هوشمند و تبدیل کاربر (Smart Linker)"]
        StepQuality["۱۰. ارزیابی ۱۲ بعدی کیفیت و بازنویسی (Quality Gate)"]
        StepSEO["۱۱. ممیزی سئوی معنایی و Schema.org (Semantic SEO)"]
        StepVisual["۱۲. تصویرساز مفهومی بخش‌های مقاله (Visual Enhancer)"]
        StepHero["۱۳. تولید تصویر شاخص ۱۶:۹ (Hero Image Generator)"]
        StepMDX["۱۴. اعتبارسنجی MDX و اصلاح ساختار (MDX Sanitizer)"]
    end

    subgraph Human_Gate_Publishing ["۵. لایه بازبینی انسانی و انتشار (CMS & Review Gate)"]
        PostActionRecord["📝 ثبت پیش‌نویس در صف بررسی (PostAction PENDING)"]
        AdminCockpit["🖥️ میزکار بررسی هوشمند تحریریه (Admin AI Cockpit)"]
        CMSPublish["🚀 انتشار نهایی در وبلاگ جهت (Published Post)"]
    end

    %% Connections
    Trigger_Layer --> Intelligence_Planning
    Intelligence_Planning --> Orchestrator_Core
    Orchestrator_Core --> Autonomous_Pipeline
    Autonomous_Pipeline --> Human_Gate_Publishing
    CMSPublish -.->|بازخورد عملکرد ترافیک و تبدیل| FeedbackEngine
```

---

## ۲. مدل‌های داده و ساختار پایگاه داده (Data Models & Schema)

تمامی رویدادها، مراحل، هزینه‌ها و گراف دانش در پایگاه داده PostgreSQL مدل‌سازی شده‌اند:

```mermaid
erDiagram
    ScheduledPost ||--o| GenerationRun : triggers
    GenerationRun ||--|{ GenerationStep : contains
    GenerationRun ||--|{ GenerationEvent : emits
    GenerationRun ||--|{ ResearchSource : cites
    GenerationRun ||--|{ ClaimVerification : verifies
    GenerationRun ||--|{ ContentQualityEvaluation : evaluates
    GenerationRun ||--o| PostAction : produces
    PostAction ||--o| Post : publishes_to
    Post ||--o{ ContentPerformance : tracks
    ContentEntity ||--|{ EntityRelation : relates_to
```

### شرح ساختارهای کلیدی دیتابیس:

1. **`ScheduledPost`**:
   - نگهدارنده تقویم محتوایی زمان‌بندی‌شده.
   - وضعیت‌ها: `PENDING`, `GENERATING`, `WAITING_APPROVAL`, `PUBLISHED`, `FAILED`.
   - فیلدها: `topic`, `title`, `primaryKeyword`, `scheduledFor`, `customPrompt`, `enableSearch`.

2. **`GenerationRun`**:
   - رکورد والد برای هر چرخه اجرای تولید مقاله.
   - فیلدها: `status` (`QUEUED`, `RUNNING`, `WAITING_REVIEW`, `SUCCEEDED`, `FAILED`, `CANCELLED`), `currentStepKey`, `progressPercent`, `inputTokens`, `outputTokens`, `totalCost`, `retryCount`.

3. **`GenerationStep`**:
   - ذخیره‌سازی وضعیت گام‌های ۱۶ گانه فرآیند همراه با ورودی و خروجی JSON.
   - فیلدها: `key`, `name`, `order`, `status`, `progressPercent`, `model`, `cost`, `output`.

4. **`GenerationEvent`**:
   - رخدادهای ریزدانه برای پخش جریانی (SSE) روی فرانت‌اند.
   - انواع رخداد: `RUN_STARTED`, `STEP_STARTED`, `STEP_PROGRESS`, `MODEL_SELECTED`, `MODEL_FALLBACK`, `RETRY_STARTED`, `STEP_COMPLETED`, `STEP_FAILED`, `BUDGET_WARNING`, `RUN_COMPLETED`.

5. **`ResearchSource`**:
   - منابع استخراج‌شده از وب زنده همراه با `url`, `title`, `publisher`, `authorityScore`, `relevanceScore`, `snippet`.

6. **`ClaimVerification`**:
   - گزاره‌های استخراج‌شده از متن برای اعتبارسنجی (`SUPPORTED`, `PARTIALLY_SUPPORTED`, `UNVERIFIED`, `CONTRADICTED`).

7. **`ContentQualityEvaluation`**:
   - کارنامه ارزیابی کیفیت در ۱۲ بعد (دقت، تطابق قصد، خوانایی، عمق علمی، اصالت، سئو و...).

8. **`ContentEntity` & `EntityRelation`**:
   - گره‌ها و یال‌های گراف دانش پلتفرم جهت (`topics`, `skills`, `tools`, `concepts`, `courses`).

9. **`BrandMemory`**:
   - مخزن متنی اصول لحن برند جهت برای تزریق متنی (RAG) به عامل‌های نگارش.

10. **`ModelRoutingConfig`**:
    - تنظیمات مدل اولیه و زنجیره Fallback به تفکیک تسک‌ها (`agentic_planner`, `research`, `content_expansion`, ...).

---

## ۳. جریان گام‌به‌گام چرخه تولید مقاله (Detailed Step-by-Step Flow)

فرآیند اجرای هوشمند از مرحله ایده‌پردازی تا انتشار نهایی شامل **۱۶ گام به هم پیوسته** با قابلیت خودترمیمی و مدیریت خطا است:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as مدیر / کران جاب
    participant Planner as 📅 Editorial Planner
    participant Orchestrator as ⚙️ Run Manager & Idempotency
    participant Router as 🔀 Multi-Model Task Router
    participant Search as 🌐 9Router Web Search & Fetch
    participant Agents as 🤖 Multi-Agent Pipeline
    participant DB as 🗄️ PostgreSQL Database
    participant Redis as 📡 Redis Pub/Sub (SSE)
    participant CMS as 📝 PostAction Review Cockpit

    Admin->>Planner: درخواست برنامه‌ریزی تقویم محتوایی
    Planner->>DB: واکشی داده‌های عملکرد گذشته (CTR و Conversions)
    Planner->>Router: اجرای پرامپت استراتژیست محتوا (agentic_planner)
    Router-->>Planner: فهرست عناوین و موضوعات با پتانسیل بالا
    Planner->>DB: درج রکوردهای ScheduledPost با وضعیت PENDING

    Note over Admin, Orchestrator: آغاز چرخه تولید مقاله (Publish Scheduled Post)

    Admin->>Orchestrator: اجرای تولید برای ScheduledPost مشخص
    Orchestrator->>DB: ایجاد رکورد GenerationRun و گام‌های متناظر
    Orchestrator->>Redis: انتشار رویداد RUN_STARTED

    %% Step 1: Search Intent
    rect rgb(240, 248, 255)
        Note over Orchestrator, Agents: گام ۱: تحلیل قصد جستجو (Search Intent)
        Orchestrator->>Agents: analyzeSearchIntent(topic, primaryKeyword)
        Agents->>Router: تسک search_intent (Gemini Flash)
        Router-->>Agents: خروجی: قصد جستجو، مرحله سفر کاربر و زاویه دید
        Agents->>DB: ذخیره خروجی در GenerationStep
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۳٪)
    end

    %% Step 2: Cannibalization
    rect rgb(255, 250, 240)
        Note over Orchestrator, Agents: گام ۲: بررسی هم‌پوشانی (Cannibalization Check)
        Orchestrator->>Agents: detectCannibalization(topic, catalog)
        Agents->>DB: مقایسه با ۳۰ مقاله اخیر منتشرشده
        Agents->>Router: تسک cannibalization (DeepSeek / Gemini Flash)
        Router-->>Agents: تصمیم: CREATE / MERGE / UPDATE_EXISTING / SKIP
        alt در صورت تصمیم SKIP
            Agents-->>Orchestrator: لغو فرآیند به دلیل هم‌پوشانی کامل
            Orchestrator->>DB: تغییر وضعیت Run به CANCELLED
        end
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۷٪)
    end

    %% Step 3: Deep Research
    rect rgb(245, 255, 245)
        Note over Orchestrator, Search: گام ۳: پژوهش عمیق وب (Deep Web Research)
        Orchestrator->>Agents: conductDeepResearch(topic, intent)
        Agents->>Search: جستجوی زنده در وب (Dual Query via 9Router)
        Search-->>Agents: نتایج جستجو و لینک‌های معتبر
        Agents->>Search: استخراج محتوای متنی صفحات اول (Web Fetch Markdown)
        Search-->>Agents: متن تمیز مقالات مرجع
        Agents->>Router: سنتز شواهد و تولید بسته شواهد (Evidence Pack via Gemini Pro)
        Router-->>Agents: منابع ارزیابی‌شده، گزاره‌های علمی و ابطال باورهای غلط
        Agents->>DB: ذخیره مراجع در جدول ResearchSource
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۱۹٪)
    end

    %% Step 4 & 5: Outline & Brand Memory
    rect rgb(255, 245, 255)
        Note over Orchestrator, Agents: گام ۴ و ۵: ساختار مقاله و بازیابی هویت برند
        Orchestrator->>Agents: تولید نقشه یادگیری و سرفصل‌ها (lightweight_outline)
        Agents->>Router: اجرای پرامپت Outline
        Router-->>Agents: سرفصل‌های سلسله‌مراتبی
        Orchestrator->>DB: بازیابی اصول لحن و ارزش‌های برند از BrandMemory (RAG)
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۲۶٪)
    end

    %% Step 6: Content Expansion
    rect rgb(255, 255, 240)
        Note over Orchestrator, Agents: گام ۶: نگارش تخصصی و کامل مقاله (Content Expansion)
        Orchestrator->>Agents: تولید متن کامل با رعایت قوانین MDX و شواهد علمی
        Agents->>Router: تسک content_expansion (Gemini 3.1 Pro - High Complexity)
        Router-->>Agents: متن کامل مقاله با فرمت Markdown، دیاگرام‌های Mermaid، ریاضیات KaTeX و جداول GFM
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۴۸٪)
    end

    %% Step 7: Fact Check
    rect rgb(240, 255, 255)
        Note over Orchestrator, Agents: گام ۷: راستی‌آزمایی گزاره‌های علمی (Fact Verification)
        Orchestrator->>Agents: verifyArticleFacts(content, evidencePack)
        Agents->>Router: تسک fact_verification
        Router-->>Agents: گزاره‌های تاییدشده، ناقص یا متناقض + متن اصلاح‌شده
        Agents->>DB: ثبت نتایج در ClaimVerification
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۶۲٪)
    end

    %% Step 8 & 9: Knowledge Graph & Smart Linker
    rect rgb(245, 245, 255)
        Note over Orchestrator, Agents: گام ۸ و ۹: گراف دانش و لینک‌سازی هوشمند (Zero 404)
        Orchestrator->>Agents: extractAndLinkEntities() -> ثبت در ContentEntity و EntityRelation
        Orchestrator->>Agents: placeSmartMentions()
        Agents->>DB: واکشی دوره‌ها و مقالات واقعی منتشرشده
        Agents->>Agents: محاسبه فرمول MentionScore و تزریق انکرتکست‌های طبیعی
        Agents->>Agents: اجرای BrokenLinkGuard جهت حذف هرگونه لینک ناموجود در دیتابیس
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۷۰٪)
    end

    %% Step 10 & 11: Quality Evaluation & Semantic SEO
    rect rgb(255, 240, 245)
        Note over Orchestrator, Agents: گام ۱۰ و ۱۱: گیت کیفیت ۱۲ بعدی و ممیزی سئوی معنایی
        Orchestrator->>Agents: evaluateContentQuality() -> نمره‌دهی ۱۲ بعدی
        alt در صورت عدم دستیابی به نمره نصاب (Overall < 88)
            Agents->>Router: اجرای حلقه بازنویسی هدفمند نقاط ضعف (Targeted Refinement)
        end
        Orchestrator->>DB: ذخیره نتایج در ContentQualityEvaluation
        Orchestrator->>Agents: runSemanticSeoAudit() -> تولید Meta Tags و Schema.org JSON-LD
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۸۳٪)
    end

    %% Step 12 & 13: Visual Enhancer & Hero Image
    rect rgb(240, 255, 240)
        Note over Orchestrator, Agents: گام ۱۲ و ۱۳: غنی‌سازی بصری و تصویر شاخص ۱۶:۹
        Orchestrator->>Agents: runContentVisualEnhancer()
        Agents->>Agents: تشخیص بخش‌های پیچیده و تولید تصاویر ۳D ایزومتریک بدون متن
        Orchestrator->>Agents: تولید تصویر شاخص ۱۶:۹ بر اساس پالت رنگی جهت (#023047, #219ebc, #ffb703)
        Orchestrator->>Router: تسک image_gen
        Router-->>Orchestrator: آدرس تصویر شاخص
        Orchestrator->>Redis: انتشار STEP_COMPLETED (پیشرفت: ۹۲٪)
    end

    %% Step 14 & 15: MDX Validation & CMS Submission
    rect rgb(250, 250, 250)
        Note over Orchestrator, CMS: گام ۱۴ و ۱۵: اعتبارسنجی MDX و ثبت در صف تایید تحریریه
        Orchestrator->>Agents: validateAndHealMdx() -> ترمیم دیاگرام‌ها و فرمول‌ها
        Orchestrator->>CMS: publishToCms() -> ساخت رکورد PostAction(CREATE, PENDING)
        Orchestrator->>DB: تغییر وضعیت ScheduledPost به WAITING_APPROVAL
        Orchestrator->>DB: تغییر وضعیت GenerationRun به WAITING_REVIEW
        Orchestrator->>Redis: انتشار RUN_COMPLETED (پیشرفت: ۱۰۰٪)
    end

    CMS-->>Admin: نمایش هشدار بررسی مقاله در میزکار مدیر
    Admin->>CMS: تایید و بازبینی نهایی (Approve PostAction)
    CMS->>DB: ایجاد یا به‌روزرسانی نهایی رکورد Post با وضعیت PUBLISHED
```

---

## ۴. وزن‌بندی مراحل و محاسبه درصد پیشرفت دقیق (Step Weight Mapping)

برای نمایش دقیق میزان پیشرفت در رابط کاربری داشبورد، هر گام دارای ضریب وزنی استاندارد است:

| شناسه گام (`stepKey`) | عنوان فارسی گام | وزن محاسباتی | ماموریت اصلی |
| :--- | :--- | :---: | :--- |
| `editorial_planning` | برنامه‌ریزی محتوایی | **۴٪** | انتخاب موضوع بر اساس داده‌های عملکردی و تقویم تحریریه |
| `search_intent` | تحلیل قصد جستجو | **۳٪** | تفکیک نوع جستجو و مرحله آگاهی/تصمیم‌گیری کاربر |
| `cannibalization` | بررسی هم‌پوشانی | **۴٪** | جلوگیری از تکرار موضوع و تضعیف سئوی سایت |
| `research` | پژوهش عمیق وب | **۱۲٪** | جستجوی لایو، خواندن صفحات اول گوگل و تولید بسته شواهد |
| `outline` | طراحی ساختار مقاله | **۵٪** | تعیین سرفصل‌ها و سیر یادگیری پداگوژیک |
| `brand_memory` | بازیابی حافظه برند | **۲٪** | بازیابی لحن صمیمی، آموزشی و تخصصی جهت |
| `content_expansion` | تولید و نگارش جامع | **۲۲٪** | نوشتن متن کامل، کدهای برنامه‌نویسی، دیاگرام‌ها و مثال‌ها |
| `fact_check` | راستی‌آزمایی ادعاها | **۱۴٪** | مطابقت گزاره‌های علمی با شواهد وب و اصلاح خودکار خطاها |
| `entity_extraction` | گراف دانش و موجودیت‌ها | **۳٪** | استخراج مهارت‌ها و ابزارها و ایجاد روابط در دیتابیس |
| `smart_mention` | لینک‌سازی هوشمند | **۵٪** | اتصال هوشمند به دوره‌ها و مقالات با محافظت کامل از ۴۰۴ |
| `quality_evaluation` | ارزیابی ۱۲ بعدی کیفیت | **۶٪** | ارزیابی نمرات کیفی و اجرای حلقه بازنویسی در صورت افت نمره |
| `semantic_seo` | سئوی معنایی و اسکیما | **۷٪** | ایجاد عنوان جذاب، توضیحات متا و اسکریپت Schema.org |
| `visual_enhancement` | تصویرسازی مفهومی بخش‌ها | **۵٪** | افزودن تصاویر سه‌بعدی ایزومتریک بدون متن به مباحث سخت |
| `hero_image` | تولید تصویر شاخص | **۴٪** | تولید بنر واید ۱۶:۹ متناسب با برند جهت |
| `mdx_validation` | اعتبارسنجی MDX | **۲٪** | تست سینتکس Mermaid، KaTeX، کادرها و لینک‌ها |
| `post_action` | ثبت در صف تایید تحریریه | **۲٪** | انتقال پیش‌نویس به PostAction جهت بازبینی انسانی |
| **مجموع کل** | — | **۱۰۰٪** | — |

---

## ۵. ماتریس تخصیص هوشمند مدل‌ها و مسیریابی وظایف (Model Routing Matrix)

سیستم از طریق فایل `src/lib/ai/task-router.ts` و جدول `model_routing_config` وظایف را به بهینه‌ترین مدل‌ها از نظر هزینه، دقت و سرعت ارسال می‌کند:

```mermaid
graph LR
    subgraph Tasks ["وظایف پردازشی (Tasks)"]
        T_Planner["Editorial Planning / Search Intent"]
        T_Outline["Outline / Cannibalization / Entities"]
        T_Expansion["Content Expansion / Deep Writing"]
        T_FactCheck["Fact Verification / Quality Gate"]
        T_SEO["Semantic SEO / Visual Enhancement"]
        T_Image["Hero & Section Image Gen"]
    end

    subgraph RouterEngine ["🔀 Task Router & Dynamic Fallback"]
        TR["Cost Calculator & Fallback Handler"]
    end

    subgraph LLM_Providers ["تامین‌کنندگان هوش مصنوعی"]
        M_Flash["⚡ Gemini 3.7 Flash Medium\n(تعادل سرعت و درک معنایی)"]
        M_DeepSeek["🚀 DeepSeek V4 Flash\n(استخراج ساختاریافته و سریع)"]
        M_Pro["🧠 Gemini 3.1 Pro\n(استدلال عمیق و نگارش پیشرفته)"]
        M_Image["🎨 Gemini 3.1 Flash Image / Imagen\n(تولید تصویر ۱۶:۹)"]
    end

    T_Planner --> TR --> M_Flash
    T_Outline --> TR --> M_DeepSeek
    T_Expansion --> TR --> M_Pro
    T_FactCheck --> TR --> M_Pro
    T_SEO --> TR --> M_Flash
    T_Image --> TR --> M_Image
```

### استراتژی مدیریت خطا و Fallback:
1. **Fallback خودکار**: در صورت بروز خطای Rate Limit یا شبکه در مدل اولیه، درخواست بلافاصله به مدل‌های جایگزین تعریف‌شده در لیست `fallbackModels` ارسال می‌شود.
2. **ارتقای پویای پیچیدگی**: برای تسک‌های حساس (`CRITICAL`) سیستم به صورت خودکار از مدل‌های Pro با پارامترهای تفکر عمیق (`reasoning_effort`) استفاده می‌کند.
3. **محاسبه لحظه‌ای هزینه**: توکن‌های ورودی/خروجی بر مبنای تعرفه دلاری محاسبه شده و در فیلدهای `inputTokens`، `outputTokens` و `cost` ثبت می‌گردند.

---

## ۶. مکانیسم لینک‌سازی هوشمند و گارد محافظت در برابر خطای ۴۰۴ (Zero-404 Internal Linking)

یکی از وجوه تمایز سیستم، جلوگیری قطعی از تولید لینک‌های فرضی و موهومی (Hallucinated Links) است:

```mermaid
flowchart TD
    StartLink["شروع مرحله Smart Internal Linking"] --> QueryDB["واکشی داده‌های واقعی از دیتابیس:\n- دوره‌های فعال\n- محصولات فروشگاه\n- مقالات منتشرشده وبلاگ (PUBLISHED)"]
    QueryDB --> ScoreCandidates["محاسبه فرمول امتیاز تبدیل:\nMentionScore = 0.45(Relevance) + 0.20(IntentFit) +\n0.15(CTR) + 0.15(ConvRate) - 0.05(SpamRisk)"]
    ScoreCandidates --> FilterTop["انتخاب کاندیداهای برتر و آماده‌سازی پرامپت اختصاصی"]
    FilterTop --> LLMPlacement["جای‌گذاری انکرتکست‌های روان فارسی و کادرهای پیشنهادی در متن"]
    LLMPlacement --> GuardValidation["🛡️ اجرای موتور BrokenLinkGuard"]
    
    subgraph GuardEngine ["موتور Broken Link Guard"]
        ExtractLinks["استخراج تمامی لینک‌های داخلی markdown و HTML"]
        MatchDB["بررسی وجود قطعی اسلاگ‌ها در دیتابیس Post / Course / Product"]
        DecisionValid{"آیا لینک در دیتابیس وجود دارد؟"}
        KeepLink["حفظ لینک معتبر"]
        UnwrapLink["حذف تگ لینک و حفظ انکرتکست اصلی (Unwrap Link)"]
    end

    GuardValidation --> ExtractLinks
    ExtractLinks --> MatchDB
    MatchDB --> DecisionValid
    DecisionValid -- بله --> KeepLink
    DecisionValid -- خیر (خطر ۴۰۴) --> UnwrapLink
    KeepLink --> CleanEmpty["پاکسازی کادرهای خالی احتمالی"]
    UnwrapLink --> CleanEmpty
    CleanEmpty --> ReturnContent["بازگرداندن متن پاکسازی‌شده و کامپایل‌شده به پایپ‌لاین"]
```

---

## ۷. گیت اعتبارسنجی کیفیت و حلقه خودترمیمی (Quality Evaluation & Self-Healing Loop)

برای تضمین استانداردهای آموزشی، متن تولیدشده قبل از تایید توسط یک عامل بازرس مستقل نمره‌دهی می‌شود:

```mermaid
flowchart TD
    DraftGenerated["متن خام پس از لینک‌سازی هوشمند"] --> InspectorAgent["عامل ارزیابی کیفی (Inspector Agent)"]
    InspectorAgent --> ScoreDimensions["محاسبه ۱۲ نمره کیفی (۰ تا ۱۰۰):\n- صحت علمی (Accuracy)\n- انطباق با قصد جستجو (Search Intent)\n- غنای اطلاعاتی (Information Gain)\n- خوانایی و نگارش فارسی (Readability)\n- پوشش معنایی (Semantic Coverage)\n- ساختار آموزشی (Structure)\n- انطباق با برند جهت (Brand Compliance)\n- کیفیت مراجع و شواهد (Citation Quality)\n- کیفیت پیوندهای داخلی (Internal Linking)\n- پتانسیل تبدیل و معرفی دوره (Conversion)\n- اصالت محتوا (Originality)\n- امتیاز کلی (Overall)"]

    ScoreDimensions --> GateCheck{"آیا نمرات از حد نصاب عبور کردند؟\n(Overall >= 88 & Accuracy >= 90 & Intent >= 85)"}
    
    GateCheck -- بله --> QualityPassed["ثبت در دیتابیس ContentQualityEvaluation و عبور به گام بعد"]
    
    GateCheck -- خیر (حداکثر ۲ تکرار) --> EmitRefineProgress["ارسال رویداد به داشبورد و آغاز حلقه اصلاح هدفمند"]
    EmitRefineProgress --> TargetedRefine["تولید مجدد بخش‌های ضعیف بر اساس Critique"]
    TargetedRefine --> InspectorAgent
```

---

## ۸. چرخه پایش کهنگی و بازتولید هوشمند محتوا (Content Decay & Refresh Lifecycle)

محتواهای منتشرشده به حال خود رها نمی‌شوند؛ کران جاب دوره‌ای پایش کهنگی محتوا وضعیت مقالات را بررسی می‌کند:

```mermaid
stateDiagram-v2
    [*] --> Published: انتشار مقاله در وبلاگ
    Published --> Monitored: گذشت بیش از ۱۴ روز از انتشار
    
    state Monitored {
        [*] --> AnalyzingDecay: بررسی ترافیک، افت رتبه و قدمت کدها
        AnalyzingDecay --> ActionDecision
        
        state ActionDecision <<choice>>
        ActionDecision --> Fresh: Freshness Score >= 85
        ActionDecision --> MinorUpdate: نیاز به اصلاح آماری یا نمونه کد
        ActionDecision --> MajorRefresh: تغییر استانداردهای تکنولوژی
    }

    Fresh --> Published: حفظ وضعیت فعلی
    MinorUpdate --> PostActionEdit: ساخت رکورد PostAction(EDIT) برای بررسی مدیر
    MajorRefresh --> TriggerWorkflow: بازآفرینی با Deep Research و شواهد جدید
    TriggerWorkflow --> PostActionEdit
    PostActionEdit --> Published: تایید مدیر در پنل
```

---

## ۹. نظارت انسانی و میزکار هوشمند مدیریت (Human-in-the-Loop AI Cockpit)

هیچ مقاله‌ای به صورت مستقیم بدون امکان بازبینی منتشر نمی‌شود مگر اینکه طبق سیاست‌های سازمان تنظیم شده باشد:

1. **مدل پیش‌نویس امن (`PostAction`)**: خروجی ارکستراتور در قالب رکورد `PostAction` با وضعیت `PENDING` ایجاد می‌شود.
2. **مشاهده زنده جریان پردازش (Live SSE Dashboard)**:
   - در مسیر `/admin/ai/runs/[runId]` مدیران می‌توانند لاگ زنده، مدل فعال، توکن‌های مصرفی، هزینه دلاری، منابع وب استخراج‌شده و گزاره‌های راستی‌آزمایی‌شده را ثانیه‌به‌ثانیه مشاهده کنند.
3. **امکان Retry گام‌به‌گام**: در صورت تمایل مدیر، هر یک از گام‌های ۱۶ گانه به صورت مستقل و بدون نیاز به اجرای مجدد کل پایپ‌لاین قابل اجرای مجدد (`resetStepForRerun`) هستند.
4. **تایید با یک کلیک**: مدیر پس از بررسی پیش‌نمایش، با یک کلیک مقاله را منتشر کرده یا دستور بازنویسی بخش خاصی را صادر می‌کند.

---

## ۱۰. خلاصه‌ی نقاط قوت و ویژگی‌های کلیدی سیستم

- 🌐 **تحقیق واقعی در وب (Real Web Grounding)**: اتصال مستقیم به موتور جستجوی وب 9Router/Exa و استخراج محتوای دست‌اول.
- 🛡️ **راستی‌آزمایی گزاره‌ها (Fact-Checking)**: استخراج ادعاها و مقابله با توهمات مدل‌های زبانی.
- 🔗 **لینک‌سازی پایدار و بدون ۴۰۴**: اعتبارسنجی قطعی اسلاگ‌ها در دیتابیس و امتیازدهی چندبعدی تبدیل.
- 🎨 **تصویرسازی مدرن و اختصاصی**: خلق خودکار بنرهای واید ۱۶:۹ بدون نوشته و با تم رنگی اختصاصی موسسه جهت.
- 🧩 **سازگاری کامل با استانداردهای MDX**: پشتیبانی از نمودارهای تعاملی Mermaid، ریاضیات فرمولی KaTeX و کادرهای Admonition.
- ⚡ **پایداری و مقاومت در برابر خطا (Fault-Tolerant & Idempotent)**: ذخیره‌سازی وضعیت در پایگاه داده و امکان ادامه کار در صورت قطعی ارتباط.
- 📈 **حلقه بازخورد تحلیلی (Feedback Loop)**: تقویت تولید موضوعات پربازدید و پرفروش بر اساس دیتای ترافیکی کاربران.
