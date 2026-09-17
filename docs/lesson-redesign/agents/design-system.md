# JAHAT Design System Specification: LMS Lesson Experience

**Author:** Agent 08 — Senior UI Designer & Design System Engineer  
**Date:** September 2026  
**Scope:** Design tokens, component variants, typography, color palettes, elevation, and state designs tailored for JAHAT brand identity.

---

## 1. Brand Tokens & Color Palette

### 1.1 Color Tokens
- **Brand Primary (Deep Academic Blue):** `#004e75` (`primary-900`)
  - Used for: Primary headlines, active chapter titles, critical emphasis, brand anchors.
- **Brand Secondary / Interactive (Vibrant Cyan):** `#219ebc` (`accent-500`)
  - Hover: `#1a8da9`
  - Subtle bg: `#219ebc15` (10% opacity)
  - Used for: Active lesson highlight, play buttons, progress fills, tab indicators, focus rings.
- **Brand Dark Contrast:** `#023047` (`slate-950` / `navy-950`)
  - Used for: Cinema backdrop, video frame canvas, theater mode backgrounds.
- **Success / Completion (Emerald):**
  - Text/Fill: `#10b981` (Emerald 500)
  - Surface: `#ecfdf5` (Emerald 50)
  - Border: `#a7f3d0` (Emerald 200)
  - Used for: Lesson completed checks, course 100% progress badges, quiz passing.
- **Warning / Countdown (Amber):**
  - Text: `#d97706` (Amber 600)
  - Surface: `#fffbeb` (Amber 50)
  - Used for: Auto-advance countdown ring, locked lesson notice.
- **Neutrals (Slate Palette):**
  - Canvas: `#f8fafc` (`slate-50`)
  - Card / Panel: `#ffffff` (`white`)
  - Border: `#e2e8f0` (`slate-200`) and `#f1f5f9` (`slate-100`)
  - Text Primary: `#0f172a` (`slate-900`)
  - Text Muted: `#64748b` (`slate-500`) and `#94a3b8` (`slate-400`)

---

## 2. Typography Hierarchy (Vazirmatn RTL)

In Persian typography, standard Latin line-heights (1.3–1.5) result in crowded letters with ascending dots colliding with descending hooks. All Persian text in JAHAT requires a minimum line-height of 1.65 to 1.8.

| Element | Size | Weight | Line-Height | Tailwind Class |
| :--- | :--- | :--- | :--- | :--- |
| **Page Title** | 18px / 20px | 900 (Black) | 1.6 | `text-lg sm:text-xl font-black text-[#004e75] leading-snug` |
| **Chapter Headline** | 14px / 15px | 800 (ExtraBold) | 1.65 | `text-sm font-extrabold text-[#004e75]` |
| **Lesson Title in List** | 13px | 700 / 900 | 1.65 | `text-xs font-bold leading-relaxed` |
| **Body Content / MDX** | 14px | 400 (Regular) | 1.8 | `text-sm text-slate-700 leading-loose font-normal` |
| **Metadata / Badges** | 11px / 12px | 600 (SemiBold) | 1.5 | `text-[11px] font-semibold text-slate-500` |
| **Timestamps / Code** | 12px | 700 (Mono) | 1.4 | `font-mono text-xs dir-ltr` |

---

## 3. Component Specifications

### 3.1 Buttons
- **Primary Action (Brand Cyan):**
  `bg-[#219ebc] hover:bg-[#1a8da9] text-white font-bold rounded-xl text-xs px-4 py-2.5 shadow-md shadow-[#219ebc]/20 transition-all active:scale-98`
- **Completed Toggle (Emerald State):**
  `bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100/80 font-black rounded-xl text-xs px-4 py-2.5 shadow-xs`
- **Secondary / Outline (Neutral):**
  `bg-white hover:bg-slate-50 text-slate-700 hover:text-[#004e75] border border-slate-200 font-bold rounded-xl text-xs px-3.5 py-2.5 transition-all`

### 3.2 Navigation & Tabs
- Container: `bg-slate-100/90 border border-slate-200/80 p-1 rounded-2xl gap-1 inline-flex`
- Tab Trigger: `rounded-xl text-xs font-bold py-2 px-3.5 text-slate-600 transition-all data-[state=active]:bg-[#219ebc] data-[state=active]:text-white data-[state=active]:shadow-sm`

### 3.3 State Illustrations & Cards
- **Loading Skeleton:** Shimmering gradient from `#f1f5f9` to `#e2e8f0` (`animate-pulse rounded-2xl`).
- **Locked State Card:** Semi-transparent dark overlay (`bg-slate-950/85 backdrop-blur-md`) with padlock icon and clear resolution CTA ("خرید دوره یا ارتقا").
- **Empty State Card:** Clean rounded-3xl container with pastel icon container (`bg-[#219ebc]/10 text-[#219ebc]`), friendly Persian copy, and a primary action button.
- **Error State Card:** Red-tinted card (`bg-rose-50 border-rose-200 text-rose-800`) with retry button.
