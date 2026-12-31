# Feature Specification: Web Gamification & Pet Sanctuary Flow

**Feature ID:** `010-web-gamification-pet-flow`  
**Parent Spec:** [jahat-web-user-area-spec.md](../008-jahat-web-user-area-spec/jahat-web-user-area-spec.md)  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn`)  
**Flutter Reference:** `apps/jahat_app/lib/pages/gamification/pet_sanctuary_page.dart`, `leaderboard_page.dart`

## 1. Problem & Goal
In the current web implementation ([account.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/account.tsx)):
1. `/learn/gamification/pet` renders a static `<Hero>` and plain care buttons (`FEED`, `PLAY`, `SLEEP`, `RENAME`) with no interactive Hodhod reaction/speech feedback and no direct shortcut to Hodhod AI chat.
2. `/learn/gamification/leaderboard` hardcodes `period=all_time` with no period switcher (`all_time` / `weekly` / `monthly`).

## 2. User Flow
1. Student enters `/learn/gamification/pet`:
   - Sees living Hodhod stage with dynamic reaction bubble and pose feedback when triggering `غذا دادن`, `بازی`, `استراحت`, or `تغییر نام`.
   - Sees clear 4-stat grid (`انرژی`, `شادی`, `گرسنگی`, `صمیمیت`) with accessible mini progress bars.
   - Has a direct `گفتگو با هدهد` link into `/chat`.
2. Student enters `/learn/gamification/leaderboard`:
   - Can switch periods via clean link-based tabs (`همه زمان‌ها`, `هفتگی`, `ماهانه`) updating `?period=...`.
   - Highlights the student's own row (`تو`) and displays Persian rank summary.

## 3. Requirements & Guardrails
- Reuse the existing `care` server action in `actions.ts` and `core("gamification/leaderboard?period=...")`.
- Validate the `period` query parameter strictly against `all_time | weekly | monthly` (default `all_time`).
- Follow strict gold rule: gold only for earned XP/stars/achievements.
- Respect `prefers-reduced-motion` and `[data-motion="reduce"]`, `48×48 CSS px` targets, and RTL layout.
- Keep Hodhod tap behavior compliant with `docs/hodhod-soul.md` (silent subtle reaction/guard feedback rather than annoying popups).
