# Screen Mockup 10: Loading Skeleton State

**Viewport:** Desktop / Mobile  
**State:** Initial page load or route transition. Content placeholders prevent Cumulative Layout Shift (CLS = 0.00).

---

## 1. ASCII Wireframe

```
+---------------------------------------------------------------------------------------------------+
| [====== Skeleton Pill ======]                                  [=== Progress Skeleton ===]        |
+-----------------------------------------------------------------------+---------------------------+
|                                                                       | سرفصل‌های دوره            |
|  +-----------------------------------------------------------------+  | [=== Search Bar Skeleton =]
|  |                                                                 |  |---------------------------|
|  |                                                                 |  | [=== Chapter 1 Skeleton =]
|  |                 16:9 Shimmering Pulse Box                       |  |   [-- Lesson Skeleton --] |
|  |                    (aspect-ratio: 16 / 9)                       |  |   [-- Lesson Skeleton --] |
|  |                                                                 |  | [=== Chapter 2 Skeleton =]
|  |                                                                 |  |   [-- Lesson Skeleton --] |
|  +-----------------------------------------------------------------+  |   [-- Lesson Skeleton --] |
|                                                                       |                           |
|  [==== Title Skeleton =====]         [==== Buttons Skeleton =====]    |                           |
|                                                                       |                           |
|  [Tab 1] [Tab 2] [Tab 3] [Tab 4]                                      |                           |
|  ------------------------------------------------------------------   |                           |
|  [===================== Text Paragraph Shimmer =====================] |                           |
|  [===================== Text Paragraph Shimmer =====================] |                           |
+-----------------------------------------------------------------------+---------------------------+
```

## 2. Skeleton Attributes
- Pulse Animation: `animate-pulse bg-slate-200/80 rounded-2xl`
- Video Stage: `aspect-video w-full bg-slate-900 animate-pulse rounded-2xl`
- No layout shifts when real content replaces the skeleton.
