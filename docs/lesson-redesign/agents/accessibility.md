# Accessibility & Inclusive Design (WCAG 2.2 AA)

**Author:** Agent 07 — Accessibility Specialist  
**Date:** September 2026  
**Scope:** Keyboard navigation, screen readers, ARIA specifications, color contrast, and RTL accessibility for JAHAT.

---

## 1. Compliance Matrix: WCAG 2.2 AA Success Criteria

| Success Criterion | Scope | Implementation Mechanism | Screen Reader Feedback (Persian) |
| :--- | :--- | :--- | :--- |
| **2.1.1 Keyboard** | All controls, buttons, seekbar, tabs | Full Tab sequence, Enter/Space activation, Left/Right arrow keys for 5s/10s seeking and volume | Seamless focus navigation across all interactive nodes |
| **2.1.2 No Keyboard Trap** | Drawers, dialogs, Bottom Sheet | Tab focus trapped within open drawer; Esc immediately dismisses drawer and restores focus | "پنجره بسته شد، بازگشت به دکمه سرفصل‌ها" |
| **2.4.7 Focus Visible** | All buttons, links, inputs | High-contrast double focus ring: `focus-visible:ring-2 focus-visible:ring-[#219ebc] focus-visible:ring-offset-2` | Clear visual outline around focused element |
| **2.5.7 Dragging Movements** | Seekbar & Bottom Sheet | Alternative single-pointer buttons: 10s skip forward/back buttons; tap to seek; explicit [X] button | No user is forced to perform complex drag or scrub gestures |
| **4.1.2 Name, Role, Value** | Video player controls & toggles | `role="slider"`, `aria-valuemin="0"`, `aria-valuemax="100"`, `aria-valuenow="25"`, `aria-valuetext="۳ دقیقه و ۱۰ ثانیه از ۱۲ دقیقه"` | Announces elapsed and total time in spoken Persian numerals |
| **4.1.3 Status Messages** | Progress save, countdown alerts | `role="status"` with `aria-live="polite"` | "وضعیت درس به تکمیل شده تغییر یافت" |
| **1.4.3 Minimum Contrast** | Persian text & iconography | Minimum 4.5:1 for standard text; minimum 3.0:1 for icons and UI borders | Sharp, crisp readability in high ambient glare or low-vision |

---

## 2. Focus Management Protocol

### Drawer Open & Close Cycle:
1. **Trigger:** Learner presses the "سرفصل‌های دوره" button (`id="curriculum-trigger"`).
2. **Open:**
   - Store `document.activeElement` reference.
   - Expand drawer / bottom sheet.
   - Move focus to the search input or first item in active chapter: `firstFocusableElement.focus()`.
   - Set `aria-hidden="true"` or `inert` on `#main-learning-content` so screen readers do not bleed into background.
3. **Close:**
   - Pressing `Escape` or clicking `[X]` closes the drawer.
   - Remove `inert`.
   - Return focus to `triggerElement.focus()`.

---

## 3. Video Player Accessibility Architecture

```html
<!-- Semantic Seekbar Container -->
<div 
  role="slider"
  tabindex="0"
  aria-label="نوار پیشرفت زمان ویدیو"
  aria-valuemin="0"
  aria-valuemax="100"
  aria-valuenow="35"
  aria-valuetext="۰۵:۱۵ از ۱۸:۳۰"
  aria-orientation="horizontal"
  class="relative h-2 w-full cursor-pointer rounded-full bg-slate-700 focus-visible:ring-2 focus-visible:ring-[#219ebc]"
>
  <div class="h-full rounded-full bg-[#219ebc]" style="width: 35%"></div>
</div>
```

### Keyboard Shortcuts Map:
- `Space` or `k`: Toggle Play / Pause.
- `ArrowRight` (in LTR video container): Seek forward 5 seconds.
- `ArrowLeft` (in LTR video container): Seek backward 5 seconds.
- `j` / `l`: Seek backward / forward 10 seconds.
- `ArrowUp` / `ArrowDown`: Increase / decrease volume by 5%.
- `m`: Toggle Mute.
- `f`: Toggle Fullscreen.
- `t`: Toggle Theater / Focus Mode.
- `Escape`: Exit Fullscreen, close active modals/drawers, or cancel 10s auto-advance countdown.
