# Screen Mockup 05: Mobile Lesson View (390px)

**Viewport:** 390px × 844px (iPhone 13/14/15 standard)  
**Layout:** Single-column vertical stack with fixed 16:9 top video player, scrollable horizontal tabs, and sticky bottom thumb action bar.

---

## 1. ASCII Wireframe

```
+---------------------------------------+
| [<-]  دوره یادگیری ماشین        [سرفصل]| <- 48px Header
+---------------------------------------+
|                                       |
|          پلیر ویدیویی ۱۶:۹            | <- Sticky Video Player
|      04:15 / 18:30 [====----]         |    (LTR Controls)
|                                       |
+---------------------------------------+
| فصل ۲: جلسه ۵                         |
| تابع هزینه و الگوریتم گرادیان نزولی   |
|                                       |
| [توضیحات] [یادداشت] [رونوشت] [پیوست]  | <- Horizontal Scroll Tabs
+---------------------------------------+
| ### درباره این جلسه                   |
| در این جلسه با تابع هزینه و نحوه       |
| محاسبه مشتق جزئی وزن‌ها آشنا می‌شویم. |
| فایل کدهای پایتون در زبانه پیوست‌ها    |
| قرار دارد.                            |
|                                       |
|                                       |
| (فضای پیمایش عمودی متن)               |
|                                       |
+---------------------------------------+
| [درس قبل <]   [تکمیل شد (v)]   [> بعدی]| <- Sticky Bottom Thumb Bar
+---------------------------------------+ (env(safe-area-inset-bottom))
```

## 2. Mobile Ergonomic Details
- Video Player: `w-full aspect-video bg-slate-950 sticky top-12 z-30 shadow-md`
- Sticky Bottom Bar:
  - `position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;`
  - `h-16 px-4 flex items-center justify-between gap-2 bg-white/95 backdrop-blur-md border-t border-slate-200`
  - Safe-area inset: `pb-[calc(0.5rem+env(safe-area-inset-bottom))]`
