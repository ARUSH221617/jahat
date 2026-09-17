# Mobile UX & Ergonomics: Small Screen LMS Experience

**Author:** Agent 06 — Senior Mobile Product Designer  
**Date:** September 2026  
**Scope:** Mobile-first interactions, responsive breakpoints (360px, 390px, 430px, 768px+ tablets), touch ergonomics, and gesture behavior for JAHAT.

---

## 1. Breakpoint Breakdown & Behavior Matrix

| Viewport | Device Class | Video Container Behavior | Curriculum Navigation | Bottom Navigation Bar | Minimum Touch Target |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **360px – 389px** | Compact Mobile (Galaxy A-series, older iPhones) | Top anchored, full-bleed 16:9, fixed height ~202px | Slide-up Modal Bottom Sheet (85% height) | Sticky Thumb-Bar with compact icons & text | 48×48px with 8px margin |
| **390px – 429px** | Standard Mobile (iPhone 13/14/15, Pixel 7) | Top anchored, 16:9 aspect ratio (~220px) | Slide-up Modal Bottom Sheet with drag handle | Sticky Thumb-Bar with full labels & completion check | 48×48px with 8px margin |
| **430px – 767px** | Large Mobile (iPhone Pro Max, Galaxy Ultra) | Top anchored, 16:9 aspect ratio (~242px) | Double-snap Bottom Sheet (50% / 90% snap points) | Sticky Thumb-Bar with status pill | 48×48px with 10px margin |
| **768px – 1023px** | Tablets (iPad mini, iPad Air portrait) | Embedded in content grid, aspect 16:9 | Toggleable Right Drawer or side-by-side split | Integrated in page header, floating thumb actions | 44×44px standard |

---

## 2. The Thumb Zone & Sticky Action Bar

Research shows over 75% of one-handed smartphone interactions occur in the bottom-middle and bottom-right thirds of the screen.

```
       +--------------------+
       |  [Video Player]    |  <- Hard to reach (passive view zone)
       |                    |
       +--------------------+
       |  [Lesson Tabs]     |  <- Neutral Reach zone
       |  [Content Body]    |
       |                    |
       |  ................  |  <- Easy Reach (Thumb Zone)
       |  [Sticky Bar:      |
       |   Prev | Done | Next]
       +--------------------+
```

### Technical Requirements for Sticky Thumb-Bar:
1. `position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;`
2. `padding-bottom: calc(0.75rem + env(safe-area-inset-bottom));` to prevent collision with iOS Home Indicator.
3. Backdrop blur (`bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-lg`).
4. Micro-haptic tactile feeling (visual active press scale: `active:scale-95`).

---

## 3. Mobile Bottom Sheet for Curriculum

Instead of the full-screen jarring modal currently in place, JAHAT must utilize a modern Bottom Sheet:
- **Visual Affordance:** Rounded top corners (`rounded-t-3xl`), drop shadow, semi-transparent backdrop overlay (`bg-black/60`).
- **Drag Handle:** 36×4px rounded pill centered at top (`bg-slate-300`).
- **Gesture Support:** Drag down to dismiss, tap backdrop to dismiss, tap explicit close button [X].
- **Scroll Segregation:** Internal list scrolls independently with smooth iOS momentum scrolling (`-webkit-overflow-scrolling: touch`).
- **Focus Retention:** Video remains visible or audio continues without resetting.

---

## 4. Landscape Auto-Orientation & Cinema Experience

When the mobile device is rotated to Landscape orientation:
- Detect via `@media (orientation: landscape) and (max-height: 500px)`.
- The video player automatically enters true edge-to-edge fullscreen.
- Controls fade out after 3 seconds of inactivity.
- Tapping anywhere reveals controls; tapping a dedicated "لیست جلسات" icon opens a floating translucent mini-curriculum overlay without exiting fullscreen.
