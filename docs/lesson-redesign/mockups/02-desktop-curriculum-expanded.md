# Screen Mockup 02: Desktop Curriculum Expanded

**Viewport:** 1440px × 900px  
**State:** Curriculum Sidebar expanded to full width (`384px`), displaying chapter accordions with active search filtering.

---

## 1. Component Breakdown & Structure

```
+-------------------------------------------------------------+
| سرفصل‌های دوره (۸ از ۱۲ درس)                                |
| [Q رگرسیون...                                             X]|
|-------------------------------------------------------------|
| نتایج جستجو: ۲ جلسه منطبق یافت شد                           |
|-------------------------------------------------------------|
| v فصل ۲: رگرسیون و بهینه‌سازی (۲/۴)                         |
|   [v] جلسه ۴: رگرسیون خطی ساده                              |
|       (تکمیل شده • ۱۸ دقیقه)                                |
|                                                             |
|   [>] جلسه ۵: تابع هزینه و الگوریتم گرادیان نزولی           |
|       • در حال مشاهده • ۲۲ دقیقه                            |
|       [نشانگر پخش زنده: موج صوتی متحرک]                     |
|                                                             |
|   [ ] جلسه ۶: رگرسیون خطی چندمتغیره و ویژگی‌های چندگانه     |
|       (مشاهده نشده • ۲۸ دقیقه)                              |
+-------------------------------------------------------------+
```

## 2. Interactive States
- **Active Lesson Card:**
  `bg-[#219ebc]/10 text-[#004e75] font-black border-r-4 border-[#219ebc] rounded-l-xl`
- **Completed Lesson Card:**
  `text-slate-600 hover:bg-slate-50 flex items-center gap-3` with emerald CheckCircle2 icon.
- **Unwatched Lesson Card:**
  `text-slate-500 hover:bg-slate-50` with slate Circle icon.
