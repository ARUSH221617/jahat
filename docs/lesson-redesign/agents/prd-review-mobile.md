# PRD Red Team Review: Mobile Ergonomics

**Reviewer:** PRD Reviewer C — Lead Mobile Product Engineer  
**Scope:** Viewport constraints (360px, 390px, 430px), bottom sheet gestures, sticky thumb bar.  
**Verdict:** APPROVED WITH REFINEMENTS

---

## 1. Mobile Usability Assessment
- **Sticky Bottom Thumb Bar:** Solves the primary complaint of one-handed phone usage.
- **Curriculum Bottom Sheet:** Replaces the jarring full-screen overlay with a modern, swipeable sheet.
- **Touch Targets:** All interactive elements respect the 48×48px minimum hit target.

## 2. Refinements
1. In the sticky thumb bar, ensure `padding-bottom: env(safe-area-inset-bottom)` is strictly applied so the iOS home swipe bar doesn't trigger accidental clicks on "درس بعدی".
2. On 360px screens (small Android devices), abbreviate button labels slightly if needed to avoid text clipping.
