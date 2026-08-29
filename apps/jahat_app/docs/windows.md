# 🖥️ Jahat Windows Desktop Implementation Plan (`windows.md`)

سند جامع معماری، طراحی رابط و تجربه کاربری متناسب با دسکتاپ، ماژول‌های فنی، سیستم ذخیره‌سازی محلی (Sqflite FFI)، پلیر تعاملی ویدیوی دسکتاپ، چت و پنل‌های چندستونه (Multi-Column Layouts)، کلیدهای میانبر، بسته‌بندی بومی و چک‌لیست تسک‌های اجرایی برای نسخه دسکتاپ ویندوز اپلیکیشن «جهت» (`jahat_app` - Flutter Windows).

---

## ۱. مرور معماری نسخه ویندوز (Windows Desktop Architecture)

نسخه ویندوز اپلیکیشن «جهت» از همان کدبیس فلاتر (`jahat_app`) استفاده می‌کند، اما به گونه‌ای بهینه‌سازی و معماری می‌شود که از **صفحات نمایش عریض (Widescreen Displays)**، **تعامل با ماوس و کیبورد**، **پنجره‌های چندگانه/ریسپانسیو دسکتاپ** و **قابلیت‌های بومی سیستم‌عامل ویندوز** نهایت استفاده را ببرد.

### ویژگی‌های کلیدی متمایز دسکتاپ ویندوز:
1. **طراحی واکنش‌گرا و ۲/۳ ستونه (Master-Detail & Split Views):** استفاده از چیدمان‌های دسکتاپی برای بخش‌های چت (شبیه تلگرام دسکتاپ)، نقشه راه و جزئیات درس، و پنل‌های آزمون.
2. **پشتیبانی کامل از ماوس، اسکرول‌بار و هوور (Hover States & Precision Scrolling):** نمایش Tooltipها، پیش‌نمایش تامبنیل در زمان هوور روی نوار پیشرفت ویدیو، و پشتیبانی از اسکرول نرم ماوس و ترک‌پد.
3. **کلیدهای میانبر فراگیر (Global & Screen Keyboard Shortcuts):** کنترل ویدیو با کیبورد (`Space` برای توقف/پخش، کلیدهای جهت‌نما برای Seek، `F` برای تمام‌صفحه، `Esc` برای بستن مودال‌ها و بازگشت).
4. **دیتابیس محلی دسکتاپ با `sqflite_common_ffi`:** استفاده از پایگاه داده بومی SQLite در ویندوز (`sqlite3.dll`) برای عملکرد فوق‌العاده سریع آفلاین بدون سربار.
5. **درگ اند دراپ فایل‌ها (Desktop File Drag & Drop):** کشیدن و رها کردن مستقیم عکس‌ها، فایل‌های دست‌نویس آزمون و داکیومنت‌ها در چت و بخش آپلود آزمون.
6. **بسته‌بندی و نصب‌کننده بومی ویندوز (Inno Setup / MSIX Installer):** تولید فایل نصبی خودکار سبک و امن با قابلیت Auto-Update.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          Flutter Windows Desktop Shell                      │
│                                                                             │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                      Custom Windows TitleBar                        │   │
│   │   [Logo & Breadcrumb]     [Window Controls: Min / Max / Close]      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│   ┌───────────────────────┬─────────────────────────────────────────────┐   │
│   │  Desktop Sidebar Nav  │               Main Content Area             │   │
│   │  - داشبورد و جهت‌یار   │  - نقشه راه عریض Duolingo با مسیر گسترده   │   │
│   │  - دوره‌ها و نقشه راه │  - پلیر سینمایی ویدیو + سرفصل‌ها در سایدبار │   │
│   │  - آزمون‌ها و Boss    │  - چت تلگرامی دسکتاپ (لیست چپ / پیام‌ها راست)│   │
│   │  - چت و پیام‌رسان     │  - درخت مهارت تمام‌صفحه (Skill Tree Canvas) │   │
│   │  - درخت مهارت و جوایز │  - کارنامه و پیشنهادات جبرانی هوشمند AI    │   │
│   └───────────────────────┴─────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                       │
        ┌──────────────────────────────┴──────────────────────────────┐
        ▼                                                             ▼
┌───────────────────────────────┐             ┌───────────────────────────────┐
│     Sqflite Common FFI        │             │      Network & Sync (Dio)     │
│   (Windows Native SQLite)     │             │    (Core API / SSE Streams)   │
└───────────────────────────────┘             └───────────────────────────────┘
```

---

## ۲. طراحی اختصاصی ماژول‌ها برای دسکتاپ ویندوز (Desktop Modules Design)

### ۲.۱. نقشه راه آموزشی در مانیتورهای عریض (Widescreen Duolingo Roadmap)
- **Wide Path Canvas:** در نمایشگرهای عریض مانیتور، نقشه راه به جای یک مسیر باریک عمودی، به صورت یک مسیر داینامیک و عریض‌تر با انشعاب‌های جذاب، ایستگاه‌های آموزشی با جزئیات غنی و پیش‌نمایش محتوا در ستون کناری (Side Preview Panel) رندر می‌شود.
- **Side Panel Preview:** با کلیک روی هر گره (Node)، به جای رفتن فوری به صفحه دیگر، یک پنل کشویی از راست باز شده و سرفصل‌ها، مدت زمان، تعداد کوییزها، جوایز XP و وضعیت پیش‌نیازها را نشان می‌دهد و دکمه «شروع مرحله» را در دسترس قرار می‌دهد.
- **Keyboard Navigation:** امکان جابه‌جایی بین گره‌ها با کلیدهای جهت‌نما (`Arrow Up / Down / Left / Right`) و باز کردن مرحله با کلید `Enter`.

### ۲.۲. پلیر تعاملی ویدیوی دسکتاپ (Desktop Interactive Video Player)
- **Cinema Mode & Split Layout:** در دسکتاپ، ویدیو با کیفیت بالا در بخش اصلی و لیست سرفصل‌ها (Chapters)، کوییزهای پیش‌رو و تب کامنت‌های تایم‌استمپ‌دار در ستون سمت راست نمایش داده می‌شوند (بدون پوشاندن محتوای ویدیو).
- **Desktop Keyboard Controls:**
  - `Space` / `K`: توقف و پخش ویدیو (Play / Pause).
  - `Arrow Left` / `Arrow Right`: عقب و جلو رفتن ۵ ثانیه‌ای (Seek 5s).
  - `J` / `L`: عقب و جلو رفتن ۱۰ ثانیه‌ای.
  - `Arrow Up` / `Arrow Down`: تنظیم صدا (Volume Control).
  - `M`: بی‌صدا کردن (Mute).
  - `F`: رفتن به حالت تمام‌صفحه (Fullscreen).
  - `C`: فعال/غیرفعال کردن زیرنویس.
- **In-Video Quiz on Desktop:** هنگام رسیدن به زمان کوئیز، ویدیو توقف یافته و جعبه سؤال به شکل جذاب و شیشه‌ای (Glassmorphic Card) با دکمه‌های پاسخ مبتنی بر کلیدهای عددی کیبورد (`1`, `2`, `3`, `4`) یا کلیک ماوس پدیدار می‌شود.
- **Hover Scrubber Thumbnail:** نمایش تامبنیل ثانیه‌های ویدیو و عناوین فصول هنگام حرکت ماوس روی نوار پیشرفت (Seekbar).

### ۲.۳. سیستم آزمون، بارگذاری برگه و نبرد Boss در ویندوز
- **Desktop Exam Workspace:** چیدمان ۲ ستونه؛ لیست سؤالات در ستون شماره‌گذاری‌شده سمت چپ و محیط مطالعه/پاسخ‌دهی سؤال جاری در بخش اصلی.
- **Drag & Drop Paper Upload:** دانش‌آموز می‌تواند فایل یا عکس پاسخ‌برگ دست‌نویس خود را مستقیماً از پوشه‌های ویندوز (File Explorer) کشیده و روی کادر آپلود رها کند (Drag & Drop) یا از طریق دیالوگ فایل نیتیو ویندوز انتخاب نماید.
- **Immersive Boss Battle:** انیمیشن‌های با کیفیت و رزولوشن بالا در مانیتور عریض، جلوه‌های نوری دسکتاپ، صدای هیجان‌انگیز استریو و دکمه‌های شلیک پاسخ با هات‌کی‌های کیبورد.

### ۲.۴. پیام‌رسان تلگرامی دسکتاپ (Telegram Desktop UX)
- **Split-Screen Chat Layout:** 
  - ستون اول (چپ): لیست چت‌ها، گروه‌ها، کانال‌ها و پشتیبانی با قابلیت جستجوی فوری (`Ctrl + F`).
  - ستون دوم (راست): فضای چت جاری، حباب‌های پیام، ارسال پیام، ایموجی‌ها، ضبط صدا با میکروفون دسکتاپ.
  - ستون سوم (انتخابی/راست): اطلاعات گروه/کانال، فایل‌های چندرسانه‌ای اشتراک‌گذاری‌شده، لینک‌ها و فایل‌های درسی.
- **Desktop File Sharing:** قابلیت چسباندن مستقیم عکس از کلیپ‌بورد ویندوز (`Ctrl + V`) برای ارسال فوری در چت یا پرسش‌های درسی.

### ۲.۵. همراه مجازی (Pet) و درخت مهارت (Skill Tree)
- **Desktop Interactive Viewer:** درخت مهارت با استفاده از قابلیت‌های ماوس (Scroll Wheel Zooming، Pan & Drag با درگ ماوس) به صورت یک کهکشان مهارتی قابل کاوش درمی‌آید.
- **Desktop Pet Widget:** حضور جهت‌یار در گوشه پایینی داشبورد دسکتاپ با واکنش به کلیک ماوس و هشدارهای حبابی برای یادآوری استریک روزانه.

---

## ۳. پکیج‌ها و تنظیمات فنی ویندوز (`pubspec.yaml` & FFI Integration)

برای پشتیبانی کامل از قابلیت‌های دسکتاپ ویندوز، وابستگی‌های زیر به کار گرفته می‌شوند:

```yaml
# Windows Desktop Specific Dependencies & Support
dependencies:
  # Native SQLite engine for Windows Desktop
  sqflite_common_ffi: ^2.3.0
  sqlite3_flutter_libs: ^0.5.24

  # Desktop Window Management & Resizing
  window_manager: ^0.3.9
  screen_retriever: ^0.1.9

  # Desktop File Drag and Drop & Native File Picker
  desktop_drop: ^0.4.4
  file_picker: ^8.0.0

  # Keyboard Shortcuts & Hotkeys
  flutter_keyboard_visibility: ^6.0.0

  # Desktop Video Player & Audio (FVP / VLC / Official Video Player FFI)
  video_player_win: ^2.2.0
```

### مقداردهی اولیه پایگاه داده محلی برای ویندوز در `lib/main.dart`:
```dart
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:sqflite/sqflite.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void initializeDesktopEnvironment() {
  if (!kIsWeb && (Platform.isWindows || Platform.isLinux)) {
    // Initialize FFI for Windows SQLite
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  }
}
```

---

## ۴. ساختار کدهای بهینه‌شده برای دسکتاپ ویندوز

```
lib/
├── config/
│   ├── desktop/             # Windows Desktop specific window settings
│   │   ├── window_config.dart
│   │   └── desktop_shortcuts.dart
├── pages/
│   ├── desktop_shell.dart   # Responsive desktop shell with custom title bar & side nav
│   ├── roadmap/
│   │   ├── desktop_roadmap_view.dart  # Wide path roadmap with side preview sheet
│   │   └── widgets/
│   ├── player/
│   │   ├── desktop_player_view.dart   # Side-by-side chapters and theater player
│   │   └── widgets/desktop_controls.dart
│   ├── exam/
│   │   ├── desktop_exam_view.dart     # Two-column exam layout with drag-drop upload
│   │   └── desktop_boss_battle.dart
│   └── chat/
│   │   └── desktop_chat_view.dart     # Multi-pane Telegram desktop layout
├── services/
│   ├── desktop/
│   │   ├── file_drop_service.dart     # Drag and drop file ingestion
│   │   └── desktop_clipboard_service.dart
│   └── database/
│       └── database_service.dart      # Hybrid Mobile/Windows SQLite init
```

---

## ۵. چک‌لیست تسک‌های اجرایی نسخه ویندوز (Windows Tasks Checklist)

### 🖥️ فاز ۱: زیرساخت بومی ویندوز و پنجره برنامه (Desktop Foundation & Shell)
- [ ] راه‌اندازی و تست اجرای محیط ویندوز با دستور `flutter run -d windows`.
- [ ] ادغام پکیج `window_manager` برای تنظیم حداقل ابعاد پنجره (حداقل `1024x720` و پیش‌فرض `1280x800`) و ذخیره آخرین موقعیت پنجره.
- [ ] طراحی تایتل‌بار اختصاصی ویندوز (Custom Window Titlebar) سازگار با جهت راست‌به‌چپ (RTL) و دکمه‌های کنترلی مینیمایز/ماکسیمایز/بستن.
- [ ] فعال‌سازی `sqflite_common_ffi` در زمان راه‌اندازی دسکتاپ برای عملیات پایگاه داده آفلاین بدون نقص.

### 🗺️ فاز ۲: نقشه راه دسکتاپ با چیدمان عریض (Desktop Widescreen Roadmap)
- [ ] پیاده‌سازی صفحه `DesktopRoadmapView` با عرض دینامیک و گرافیک با رزولوشن دسکتاپ.
- [ ] طراحی پنل جانبی پیش‌نمایش مرحله (Node Preview Side Sheet) هنگام کلیک روی گره‌ها.
- [ ] اضافه کردن هات‌کی‌های کیبورد جهت ناوبری بین ایستگاه‌های نقشه راه با کلیدهای جهت‌نما و `Enter`.
- [ ] بهینه‌سازی انیمیشن‌های هوور ماوس روی گره‌ها با افکت‌های نورانی و تولتیپ‌های توضیحی.

### 🎬 فاز ۳: پلیر تعاملی ویدیوی دسکتاپ و شورت‌کات‌ها (Desktop Interactive Player)
- [ ] پیاده‌سازی چیدمان سینمایی دسکتاپ (`DesktopPlayerView`) شامل پخش ویدیو در چپ/وسط و لیست فصول/کامنت‌ها در سایدبار راست.
- [ ] پیاده‌سازی لیسنر کلیدهای میانبر استاندارد کیبورد دسکتاپ (`Space`, `Arrow Keys`, `J/L`, `M`, `F`).
- [ ] اضافه کردن پیش‌نمایش شناور سرفصل‌ها هنگام حرکت نشانگر ماوس روی نوار پیشرفت (Seekbar Hover Preview).
- [ ] طراحی مدال کوییز دسکتاپ با امکان انتخاب گزینه‌ها با کلیدهای عددی کیبورد یا کلیک ماوس.

### 📝 فاز ۴: آزمون‌ها، Boss Battle و آپلود درگ اند دراپ (Desktop Exam & Drop Zone)
- [ ] ساخت نمای دو ستونه آزمون (`DesktopExamView`) با جدول دسترسی سریع به سؤالات.
- [ ] پیاده‌سازی کامپوننت Drag & Drop با پکیج `desktop_drop` برای رها کردن عکس‌های برگه امتحانی مستقیماً از ویندوز اکسپلورر.
- [ ] طراحی صفحه مبارزه با Boss با ابعاد عریض دسکتاپ، جلوه‌های بصری با کیفیت و نرخ فریم ۶۰/۱۲۰ هرتز.

### 💬 فاز ۵: پیام‌رسان تلگرامی دسکتاپ (Multi-Pane Desktop Chat)
- [ ] پیاده‌سازی ساختار چندستونه دسکتاپ (Master-Detail Layout) شامل لیست گفتگوها در چپ و فضای پیام‌ها در راست.
- [ ] پشتیبانی از Paste عکس مستقیم از حافظه کلیپ‌بورد ویندوز (`Ctrl + V`).
- [ ] پشتیبانی از ارسال پیام با فشردن کلید `Enter` و ایجاد خط جدید با `Shift + Enter`.
- [ ] پنل جانبی جزئیات مخاطب، کانال، مربی و فایل‌های مدیا به سبک Telegram Desktop.

### 🌌 فاز ۶: درخت مهارت، لیدربورد و همراه مجازی دسکتاپ
- [ ] پیاده‌سازی زوم با اسکرول ماوس (Mouse Wheel Zoom) و پن (Pan) در صفحه `SkillTreePage`.
- [ ] جدول رتبه‌بندی با ستون‌های جامع و فیلترهای سریع برای نمایش در مانیتور دسکتاپ.
- [ ] ویجت دسکتاپی جهت‌یار (Pet) در داشبورد با انیمیشن‌های تعاملی و پشتیبانی از هوور.

### 📦 فاز ۷: ساخت فایل نصبی و خروجی نهایی ویندوز (Packaging & Distribution)
- [ ] بهینه‌سازی بیلد Release ویندوز با فعال‌سازی Obfuscation و Tree-shaking.
- [ ] ساخت اسکریپت Inno Setup (`windows/installer.iss`) برای تولید فایل Setup نصبی استاندارد با آیکون اختصاصی و شورت‌کات دسکتاپ.
- [ ] پیکربندی پشتیبانی از معماری x64 ویندوز ۱۰ و ۱۱.
- [ ] تست کامل عملکرد آفلاین و آنلاین نسخه ویندوز.
