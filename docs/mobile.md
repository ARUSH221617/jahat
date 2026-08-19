# 📱 Jahat Mobile App Implementation Plan (`mobile.md`)

سند جامع معماری اپلیکیشن موبایل «جهت»، طراحی ماژول‌های UI/UX، سیستم استیت منجمنت (Riverpod + Flutter Hooks)، پلیر ویدیو تعاملی، سیستم آزمون و Boss Battle، چت تلگرامی، موتور گیمیفیکیشن و همراه مجازی (Pet)، سینک دیتابیس محلی (Sqflite) و چک‌لیست تسک‌های اجرایی برای ریپازیتوری `jahat_app` (Flutter).

---

## ۱. مرور معماری اپلیکیشن موبایل (Mobile Architecture Overview)

اپلیکیشن موبایل «جهت» با فریم‌ورک **Flutter** و زبان Dart با الگوگیری از تجربه کاربری مدرن Duolingo (برای مسیر آموزش و گیمیفیکیشن) و Telegram (برای بخش گفت‌وگو و پشتیبانی) طراحی می‌شود.

### اصول معماری (Clean Modular Architecture):
1. **Presentation Layer (UI & Widgets):** استفاده از `HookConsumerWidget`، صفحات تمیز، انیمیشن‌های روان و کامپوننت‌های ماژولار با پشتیبانی کامل از راست‌به‌چپ (RTL) و تایپوگرافی اختصاصی `IRANSans` / `IRANYekan`.
2. **State Management Layer (Riverpod):** استفاده از `StateNotifierProvider` و `AsyncNotifier` برای مدیریت واکنش‌گرای وضعیت‌ها، کش‌گذاری، مدیریت خطاهای شبکه و رندر لحظه‌ای.
3. **Data & Persistence Layer:**
   - **Local DB (Sqflite & DAOs):** ذخیره‌سازی آفلاین دوره‌ها، پیشرفت دروس، صف پیام‌های ارسال‌نشده چت و استیت‌های گیمیفیکیشن.
   - **Network Service (Dio):** هندلینگ خودکار توکن‌های احراز هویت، Interceptor برای لاگ و رفرش توکن، کش هوشمند HTTP و پشتیبانی از دانلود محتوا.
4. **Real-time & Sync Layer:** اتصال به وب‌سوکت یا SSE برای دریافت لحظه‌ای پیام‌های چت، رویدادهای سرور و نوتیفیکیشن‌ها.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Flutter UI Presentation                         │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────────────────┐ │
│  │ Duolingo Roadmap │  │ Interactive Video│  │  Boss Battle & Exam   │ │
│  │   Path Renderer  │  │  Player Canvas   │  │       Engine          │ │
│  └─────────┬────────┘  └────────┬─────────┘  └───────────┬───────────┘ │
│            │                    │                        │             │
│  ┌─────────┴────────┐  ┌────────┴─────────┐  ┌───────────┴───────────┐ │
│  │   Telegram-like  │  │  Gamification,   │  │ AI Weakness Diagnostic│ │
│  │    Chat Module   │  │ Pet & Skill Tree │  │    & Remedial Cards   │ │
│  └─────────┬────────┘  └────────┬─────────┘  └───────────┬───────────┘ │
└────────────┼────────────────────┼────────────────────────┼─────────────┘
             │                    │                        │
             ▼                    ▼                        ▼
┌────────────────────────────────────────────────────────────────────────┐
│                  Riverpod State Management Layer                       │
│  (RoadmapProvider, VideoPlayerProvider, ExamProvider, ChatProvider,   │
│                 GamificationProvider, PetProvider)                     │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
         ┌─────────────────────────┴─────────────────────────┐
         ▼                                                   ▼
┌─────────────────────────────────┐         ┌─────────────────────────────────┐
│     Local SQLite Database       │         │   Network & API Layer (Dio)     │
│   (RoadmapDao, ChatDao, etc.)   │◄───────►│  (Jahat Core REST / SSE / WS)   │
└─────────────────────────────────┘         └─────────────────────────────────┘
```

---

## ۲. طراحی ویژگی‌های کلیدی اپلیکیشن (Core Feature Breakdown)

### ۲.۱. نقشه راه آموزشی شبیه Duolingo (Duolingo-style Roadmap)
- **Visual Path Canvas:** رندر مسیر پرپیچ‌وخم و ارگانیک عمودی (Zigzag / S-Curve Path) با استفاده از CustomPainter و نقاط شناور (Stepping Stones).
- **Node Variants & Icons:**
  - 🎬 **Video Lesson:** آیکون پخش ویدیو، دارای نشانگر پیشرفت درصدی.
  - 📖 **Lesson/Reading:** آیکون جزوه درسی و مطالعه.
  - ⚡ **Mini Exam:** آیکون آزمونک سریع با محاسبه ستاره (۱ تا ۳ ستاره).
  - 👑 **Boss Battle:** گره ویژه بزرگ با آیکون تاج یا کاراکتر غول، افکت‌های نوری و تپش انیمیشنی (Pulse Glow).
  - 🏆 **Final Exam:** گره پایانی فصل/دوره با قفل طلایی.
  - 👨‍🏫 **Consultation / Task:** گره مشاوره یا تسک ارسالی استاد.
- **Node States:**
  - `LOCKED`: خاکستری با آیکون قفل.
  - `AVAILABLE` (Current Target): رنگی، همراه با انیمیشن راهنما یا کاراکتر جهت‌یار (Pet) که بالای این گره ایستاده است.
  - `COMPLETED`: طلایی/سبز با نمایش تعداد ستاره‌های دریافتی.
- **Scroll Position Anchor:** پرش خودکار دوربین/لیست به موقعیت آخرین گره فعال کاربر هنگام ورود به صفحه.

### ۲.۲. پلیر تعاملی ویدیو (Interactive Educational Video Player)
- **Segmented Chapters:** نمایش لیست سرفصل‌های ویدیو در پایین پلیر شبیه یوتیوب با قابلیت پرش به زمان مشخص و امکان محدود کردن اسکیپ در صورت تنظیم مربی.
- **In-Video Quiz Modal:**
  - بررسی زمان جاری ویدیو با دقت میلی‌ثانیه (`videoPlayerController.position`).
  - توقف خودکار ویدیو (`controller.pause()`) به محض رسیدن به تایم‌استمپ کوییز.
  - باز شدن باتم‌شیت یا جعبه سؤال شناور در پایین صفحه بدون خارج شدن از حالت پخش.
  - ارائه سؤال ۲ گزینه‌ای یا ۴ گزینه‌ای؛ پس از پاسخ کاربر، انیمیشن صحیح/غلط با فیدبک صوتی/لرزشی (Haptic) پخش شده، XP اختصاص یافته و ویدیو ادامه می‌یابد (`controller.play()`).
- **Timestamp Comments & Q&A:**
  - لیست پیام‌ها و پرسش‌های دیگر دانش‌آموزان به همراه تایم‌استمپ دقیق روی نوار پیشرفت (Seekbar Markers).
  - دکمه "پرسش در این لحظه" که زمان فعلی ویدیو را در فرم سؤال ذخیره کرده و برای مربی یا پشتیبان ارسال می‌کند.

### ۲.۳. سیستم آزمون، بارگذاری برگه و نبرد Boss (Exams & Boss Battle)
- **Exam Environment:**
  - تایمر معکوس در هدر آزمون با هشدار دقایق پایانی.
  - پشتیبانی از سؤالات صحیح/غلط، تستی، پاسخ کوتاه و تشریحی.
- **Paper Answer Upload (ارسال پاسخ روی کاغذ):**
  - ادغام با پکیج دوربین و گالری (`image_picker`).
  - امکان پیش‌نمایش تصویر برگه، چرخش، برش و فشرده‌سازی قبل از آپلود مستقیم به سرور.
- **Boss Battle Experience:**
  - رابط کاربری شبیه بازی‌های RPG: نمایش نوار جان غول (Boss HP Bar) در بالای صفحه و نوار جان/سپر دانش‌آموز.
  - با هر پاسخ صحیح، انیمیشن پرتاب ضربه (Attack/Spell) اجرا شده و از HP غول کاسته می‌شود.
  - در صورت پاسخ غلط، غول ضربه زده و کاربر شانس از دست می‌دهد.
  - صفحه شکست غول (Victory Screen) همراه با افکت انفجار ذرات (Confetti) و اهدای نشان‌های خاص.

### ۲.۴. موتور نمایش ضعف و پیشنهادهای جبرانی هوش مصنوعی (AI Remedial Cards)
- دریافت گزارش تشخیصی پس از ثبت کارنامه آزمون.
- کارت‌های جبرانی هوشمند با دکمه‌های اکشن مستقیم:
  - 🎥 **دکمه «مشاهده بخش رفع اشکال»:** باز کردن مستقیم پلیر ویدیو و Seek خودکار به زمان شروع (مثلاً دقیقه ۱۲:۳۰) و هایلایت تا پایان بخش.
  - 📖 **دکمه «مطالعه صفحه کتاب»:** باز کردن فایل PDF کتاب دقیقا در صفحه موردنظر.
  - ✍️ **دکمه «حل ۵ تمرین مشابه»:** آغاز کوئیز تمرینی ۵ سؤاله برای تثبیت مهارت.

### ۲.۵. سیستم چت و پشتیبانی به سبک تلگرام (Telegram-style Chat)
- **Chat Tabs & Filter:** تفکیک هوشمند تب‌ها: همه، چت مربی، گروه‌های کلاسی، کانال‌های اطلاعیه، پشتیبانی.
- **Rich Media Messaging:**
  - ضبط و ارسال پیام صوتی (Voice Note) با نوار موج صدا (`audio_waveforms`).
  - ارسال عکس و فیلم با فشرده‌سازی خودکار و پیش‌نمایش کش‌شده.
  - ارسال فایل داکیومنت و PDF.
  - پاسخ به پیام (Reply)، فوروارد، پین کردن پیام در کانال‌ها.
- **Support & Ticketing:** اتصال اختصاصی به پشتیبان دوره با نمایش وضعیت آنلاین/آفلاین بودن پشتیبان.

### ۲.۶. سیستم گیمیفیکیشن، درخت مهارت و موجودیت مجازی (Gamification & Pet)
- **Gamification Header Bar:** نمایش تراز لول، نوار امتیاز XP، تعداد روزهای استمرار با آیکون آتش متحرک (`🔥 12 Days Streak`) و سکه‌ها/الماس‌ها.
- **Skill Tree:** صفحه گرافیکی درخت مهارتی (نمودار درختی شاخه‌ای) که وضعیت باز شدن مباحث پایه و پیشرفته را نشان می‌دهد.
- **Pet / جهت‌یار Companion:**
  - کاراکتر تعاملی دو بعدی روی داشبورد و نقشه راه با انیمیشن‌های متنوع (خوشحال، خواب‌آلود، گرسنه، در حال مطالعه).
  - سیستم تکامل پت (تخم ➔ نوزاد ➔ نوجوان ➔ استاد) بر اساس XP کسب‌شده.
  - امکان تغییر کلاه، پوسته و لباس پت با جوایز به دست آمده از Boss Battleها.

---

## ۳. ساختار فایل‌ها و پکیج‌های موبایل (`lib/` Directory Layout)

```
lib/
├── config/
│   ├── routes/              # GoRouter route definitions
│   │   ├── app_routes.dart
│   │   └── router.dart
│   └── theme/               # Design tokens, colors, fonts, theme data
│       ├── app_colors.dart
│       └── app_theme.dart
├── models/
│   ├── roadmap/             # Roadmap, RoadmapNode, NodeProgress models
│   │   ├── roadmap_model.dart
│   │   └── roadmap_node_model.dart
│   ├── video/               # VideoChapter, InVideoQuiz, TimestampComment
│   │   ├── video_chapter.dart
│   │   └── in_video_quiz.dart
│   ├── exam/                # Exam, Question, Submission, BossBattle models
│   │   ├── exam_model.dart
│   │   └── boss_battle_state.dart
│   ├── ai/                  # AI WeaknessDiagnosis, RemedialRecommendation
│   │   └── remedial_model.dart
│   ├── chat/                # ChatRoom, ChatMessage, Member models
│   │   ├── chat_room_model.dart
│   │   └── chat_message_model.dart
│   └── gamification/        # GamificationSummary, PetModel, SkillTree, Achievement
│       ├── gamification_model.dart
│       └── pet_model.dart
├── pages/
│   ├── roadmap/             # Duolingo-style roadmap screen
│   │   ├── roadmap_page.dart
│   │   └── widgets/         # Custom painters, node buttons, path curves
│   ├── player/              # Interactive video player screen
│   │   ├── interactive_player_page.dart
│   │   └── widgets/         # In-video quiz sheet, chapter scrubber, comments
│   ├── exam/                # Exam taking, Boss Battle & result pages
│   │   ├── exam_screen.dart
│   │   ├── boss_battle_screen.dart
│   │   ├── paper_upload_screen.dart
│   │   └── exam_result_report_page.dart
│   ├── chat/                # Telegram-like messaging pages
│   │   ├── chat_list_page.dart
│   │   ├── chat_room_page.dart
│   │   └── widgets/         # Voice recorder, media preview, message bubble
│   ├── gamification/        # Gamification views
│   │   ├── skill_tree_page.dart
│   │   ├── leaderboard_page.dart
│   │   └── pet_sanctuary_page.dart
│   └── dashboard/           # Home dashboard with Pet and quick resume
│       └── dashboard_page.dart
├── provider/
│   ├── roadmap_provider.dart
│   ├── interactive_video_provider.dart
│   ├── exam_provider.dart
│   ├── remedial_provider.dart
│   ├── chat_provider.dart
│   ├── gamification_provider.dart
│   └── pet_provider.dart
├── services/
│   ├── api/                 # API endpoints mapping
│   │   └── api_endpoints.dart
│   ├── database/            # Local Sqflite DAOs
│   │   ├── roadmap_dao.dart
│   │   ├── chat_dao.dart
│   │   └── gamification_dao.dart
│   ├── sync/                # Offline-first sync manager
│   │   └── offline_sync_service.dart
│   └── audio/               # Voice player & recorder helpers
└── widgets/                 # Reusable UI components, buttons, dialogs, badges
```

---

## ۴. برنامه‌ریزی و چک‌لیست تسک‌های اجرایی موبایل (Mobile Tasks Checklist)

### 🗺️ فاز ۱: پیاده‌سازی صفحه نقشه راه آموزشی (Duolingo-style Roadmap)
- [ ] ساخت مدل‌های `RoadmapModel`، `RoadmapNodeModel` و `NodeProgressModel` در دایرکتوری `lib/models/roadmap/`.
- [ ] پیاده‌سازی DAO محلی `lib/services/database/roadmap_dao.dart` برای کش آفلاین نقشه راه.
- [ ] پیاده‌سازی `RoadmapProvider` با قابلیت دریافت نقشه راه از سرور و همگام‌سازی محلی.
- [ ] توسعه ویجت اختصاصی `RoadmapPathPainter` برای رسم منحنی‌های نرم و زیگزاگی مسیر بین گره‌ها.
- [ ] ساخت ویجت‌های انواع گره‌ها (Video Node, Exam Node, Boss Battle Node, Consultation Node) با استیت‌های Locked/Active/Done.
- [ ] پیاده‌سازی رفتار Scroll-to-active-node برای فوکوس خودکار روی درس جاری کاربر.

### 🎥 فاز ۲: پلیر ویدیو تعاملی و آزمونک‌های درون ویدیو (Interactive Video Player)
- [ ] ارتقا و یکپارچه‌سازی پلیر با پکیج‌های `video_player` یا `chewie` در `lib/pages/player/`.
- [ ] پیاده‌سازی لایه فصول ویدیو (Video Chapters Bar) با قابلیت پرش مستقیم به بخش‌های مختلف درس.
- [ ] ساخت سرویس لیسنر میلی‌ثانیه‌ای تایم‌استمپ ویدیو برای تشخیص زمان‌های کوئیز.
- [ ] طراحی دیالوگ/باتم‌شیت پاپ‌آپ کوییز درون ویدیو (`InVideoQuizSheet`):
  - توقف خودکار ویدیو، ثبت پاسخ تستی، ارسال نتیجه به سرور و نمایش فیدبک امتیاز.
- [ ] ساخت تب کامنت‌ها و پرسش‌های متصل به تایم‌استمپ (Timestamped Q&A Drawer) زیر پلیر.

### ⚔️ فاز ۳: موتور آزمون، بارگذاری برگه و نبرد Boss Battle
- [ ] توسعه صفحه جامع آزمون با ساپورت انواع فرمت سؤالات (چندگزینه‌ای، درست/غلط، کوتاه).
- [ ] ساخت کامپوننت آپلود برگه دست‌نویس (`PaperUploadWidget`):
  - گرفتن عکس با دوربین گوشی، کراپ و فشرده‌سازی عکس، نمایش نوار پیشرفت آپلود.
- [ ] پیاده‌سازی کامل رابط کاربری نبرد غول (`BossBattleScreen`):
  - رندر کاراکتر غول و انیمیشن‌های شیک وارد شدن ضربه (Hit reaction).
  - نوار HP تعاملی با افکت لرزش صفحه (Screen Shake) در زمان ضربه سنگین.
  - محاسبه بلادرنگ پیروزی و نمایش صفحه پیروزی (Boss Defeated Celebration).
- [ ] پیاده‌سازی صفحه گزارش کارنامه جامع و نمایش تراز مهارتی.

### 🧠 فاز ۴: کارت‌های جبرانی هوش مصنوعی (AI Remedial Dashboard)
- [ ] ساخت مدل و پرووایدر `RemedialProvider` برای دریافت پیشنهادات جبرانی اختصاصی از سرور.
- [ ] طراحی کارت‌های بصری جذاب رفع اشکال در صفحه کارنامه و داشبورد دانش‌آموز.
- [ ] اتصال اکشن دکمه «مشاهده ویدیو» به پلیر ویدیو با پارامترهای `startSec` و `endSec` برای نمایش مستقیم برش ویدیویی رفع اشکال.
- [ ] اتصال دکمه «حل تمرین» به کوئیز تمرینی سبک.

### 💬 فاز ۵: سیستم چت و پیام‌رسانی تلگرام‌گونه (Telegram-like Chat System)
- [ ] طراحی صفحه لیست گفتگوها (`ChatListPage`) با تب‌های دسته‌بندی‌شده (دوره‌ها، پشتیبانی، کانال‌ها، خصوصی).
- [ ] ساخت صفحه چت (`ChatRoomPage`) با حباب‌های مدرن پیام (Message Bubbles)، نمایش زمان، وضعیت ارسال (تیک خاکستری/سبز).
- [ ] پیاده‌سازی ماژول ارسال صوت با رکوردر و انیمیشن ویوفرم صوتی (`audio_waveforms`).
- [ ] پیاده‌سازی انتخاب‌گر و ارسال فایل‌های رسانه‌ای (عکس، ویدیو، PDF).
- [ ] اتصال لیسنر ریل‌تایم SSE / WebSocket برای دریافت فوری پیام‌های ورودی و همگام‌سازی با دیتابیس Sqflite محلی.

### 🎮 فاز ۶: سیستم گیمیفیکیشن، درخت مهارت و همراه مجازی (Pet Sanctuary)
- [ ] پیاده‌سازی هدر گیمیفیکیشن سراسری (نمایش XP، لول، استریک روزانه با شعله آتش انیمیشنی).
- [ ] ساخت صفحه بصری درخت مهارت (`SkillTreePage`) با قابلیت زوم و پن (Interactive Viewer) برای مشاهده پیشرفت موضوعی دروس.
- [ ] توسعه صفحه جدول رتبه‌بندی دانش‌آموزان (`LeaderboardPage`) با تب‌های هفتگی و کلی.
- [ ] طراحی و انیمیشن‌سازی کاراکتر پت (جهت‌یار) در صفحه داشبورد و صفحه اختصاصی نگهداری پت:
  - نمایش حالات مختلف روحی (خوشحال، نیاز به تمرین، پرانرژی).
  - امکان ارتقا و رشد مرحله‌ای پت با کسب امتیازات درسی.

### 🔄 فاز ۷: سینک آفلاین، کشینگ و تست‌های نهایی (Offline Sync & Hardening)
- [ ] پیاده‌سازی `OfflineSyncService` برای کش خودکار سرفصل‌ها و همگام‌سازی پاسخ‌های آزمون در زمان قطعی اینترنت.
- [ ] بهینه‌سازی فونت‌ها، تصاویر و تایپوگرافی فارسی برای نمایش بی‌نقص در دستگاه‌های با ابعاد گوناگون.
- [ ] نوشتن تست‌های جامع ویجت‌ها و پرووایدرها (`test/roadmap_test.dart`, `test/exam_test.dart`, `test/chat_test.dart`).
