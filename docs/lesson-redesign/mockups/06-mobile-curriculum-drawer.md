# Screen Mockup 06: Mobile Curriculum Bottom Sheet

**Viewport:** 390px × 844px  
**State:** Slide-up Modal Bottom Sheet covering 75% of the viewport with a physical drag handle, keeping the top player partially visible or cleanly anchorable.

---

## 1. ASCII Wireframe

```
+---------------------------------------+
|          پلیر ویدیویی در پس‌زمینه      | (نیمه‌تاریک شده توسط Backdrop)
+---------------------------------------+
|  +=================================+  |
|  |           [== دستگیره ==]       |  | <- Drag Handle (36x4px)
|  | سرفصل‌های دوره              [X] |  |
|  | [Q جستجو در درس‌ها...          ] |  |
|  |---------------------------------|  |
|  | v فصل ۱: مبانی و آمار (۴/۴)     |  |
|  | v فصل ۲: رگرسیون (۲/۴)          |  |
|  |   [v] ۴. رگرسیون خطی ساده       |  |
|  |       (۱۸ دقیقه)                |  |
|  |                                 |  |
|  |   [>] ۵. تابع هزینه و گرادیان * |  | <- جلسه در حال پخش
|  |       (۲۲ دقیقه - در حال مشاهده)|  |
|  |                                 |  |
|  |   [ ] ۶. رگرسیون چندمتغیره      |  |
|  |       (۲۸ دقیقه)                |  |
|  |                                 |  |
|  | > فصل ۳: دسته‌بندی (۰/۴)        |  |
|  +=================================+  |
+---------------------------------------+
```

## 2. Interaction Specifications
- Trigger: Clicking `[سرفصل]` in the top header or action bar.
- Gesture: Drag down on handle or tap darkened backdrop to dismiss.
- Selection: Tapping any lesson smoothly closes the bottom sheet, scrolls to top, and begins playback.
