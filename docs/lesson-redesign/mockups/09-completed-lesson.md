# Screen Mockup 09: Completed Lesson & 10-Second Auto-Advance Overlay

**Viewport:** Desktop / Mobile  
**State:** Video reached 100% completion. The 10-second cancelable auto-advance card is rendered directly on top of the video stage.

---

## 1. ASCII Wireframe

```
+---------------------------------------------------------------------------------------------------+
|                                                                                                   |
|  +---------------------------------------------------------------------------------------------+  |
|  |                                                                                             |  |
|  |           +=============================================================+                   |  |
|  |           |                     (v) درس با موفقیت تکمیل شد              |                   |  |
|  |           |-------------------------------------------------------------|                   |  |
|  |           | درس بعدی:                                                   |                   |  |
|  |           | جلسه ۶: رگرسیون خطی چندمتغیره و انتخاب ویژگی‌ها             |                   |  |
|  |           | مدت زمان: ۲۸ دقیقه                                          |                   |  |
|  |           |                                                             |                   |  |
|  |           |             [   ( ۸ ثانیه تا شروع خودکار )   ]              |                   |  |
|  |           |           شمارنده معکوس با انیمیشن دایره‌ای                |                   |  |
|  |           |                                                             |                   |  |
|  |           | [مشاهده هم‌اکنون درس بعدی (Enter)]    [لغو انتقال خودکار (Esc)]|                   |  |
|  |           +=============================================================+                   |  |
|  |                                                                                             |  |
|  +---------------------------------------------------------------------------------------------+  |
|                                                                                                   |
+---------------------------------------------------------------------------------------------------+
```

## 2. Behavioral Logic
- If user clicks **[مشاهده هم‌اکنون درس بعدی]**: Immediately switches URL to `?lesson=<nextLessonId>` and autoplays.
- If user clicks **[لغو انتقال خودکار]** or presses `Escape`:
  - Timer cancels immediately.
  - Overlay transforms into a "پایان درس" review card with buttons: *"پخش مجدد ویدیو"* and *"ثبت یادداشت"*.
- If user focuses any text input below the video, timer pauses immediately.
