# Feature Specification: Web Home HUD & Roadmap Flow Alignment

**Feature ID:** `011-web-home-roadmap-flow`  
**Parent Spec:** [jahat-web-user-area-spec.md](../008-jahat-web-user-area-spec/jahat-web-user-area-spec.md)  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn`)  
**Flutter Reference:** `apps/jahat_app/lib/pages/dashboard.dart`, `apps/jahat_app/lib/pages/roadmap/roadmap_page.dart`, `roadmap_node_content_sheet.dart`

## 1. Problem & Goal
In the current web implementation ([library.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/library.tsx)):
1. The Home HUD bar wraps XP, Gems, and Streak in a single `<Link href="/learn/gamification">`, whereas Flutter lets students tap each stat pill to jump straight to its destination (Streak → Pet, Gems → Leaderboard, XP/Level → Sanctuary Hub).
2. The Home quick-action grid has 3 shortcuts (`مرور لایتنر`, `آزمون‌ها`, `گزارش یادگیری`) and omits `رفع اشکال` (`/learn/remedial`).
3. The Roadmap renders only a vertical `<ol>` with inline `<details>` accordions instead of a visual stepping-stone path + contextual node sheet alongside an accessible list view.

## 2. User Flow
1. **Home (`/learn`):**
   - Individual tactile HUD pills:
     - Level/XP → `/learn/gamification`
     - Gems (`الماس`) → `/learn/gamification/leaderboard`
     - Streak (`روز پیاپی`) → `/learn/gamification/pet`
   - Quick-action grid includes 4 balanced items: `مرور لایتنر` (with live due count), `آزمون‌ها`, `رفع اشکال`, `گزارش یادگیری`.
2. **Roadmap (`/learn/roadmap/:courseId`):**
   - Toggle between **نقشه مسیر** (visual alternating stepping-stone path grouped by chapters with emerald completed, cobalt active + Hodhod badge, violet hex boss, slate locked nodes) and **فهرست گام‌ها** (semantic `<ol>` list view for keyboard/screen-reader comfort).
   - Clicking any stepping stone opens a **contextual node panel/sheet** (`role="dialog"` on mobile / clean sticky side panel or expandable sheet on desktop) showing node title, chapter, activity type, status, exact unlock requirement if locked, earned stars if completed, XP reward, and primary CTA (`ادامه درس`, `مشاهده درس`, `ورود به آزمون`, `شروع نبرد غول`).
   - Escape key closes the node sheet and returns focus cleanly.

## 3. Requirements & Guardrails
- Keep all server data fetching in `library.tsx` (zero new unauthenticated client fetches).
- Preserve existing `lockHint`, `states`, `activities`, course switcher, and progress bar semantics.
- Strict gold rule: gold only for earned stars/XP/rewards.
- Respect `prefers-reduced-motion`, `[data-motion="reduce"]`, light/dark themes, RTL layout, and `48×48 CSS px` minimum tap targets.
- No fake locked/unlocked states; keep exact canonical `status` values from `pathFor(id)`.
