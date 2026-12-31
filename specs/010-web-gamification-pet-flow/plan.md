# Implementation Plan: Web Gamification & Pet Sanctuary Flow

**Spec:** [spec.md](./spec.md)

## File Ownership (Zero Overlap)
- **Create:** `apps/web/src/app/(student)/learn/pet-stage.tsx` (Client component wrapping Hodhod care buttons, optimistic pending feedback message, subtle pose animation/aura, and direct `/chat` link)
- **Edit:** `apps/web/src/app/(student)/learn/account.tsx` (Add leaderboard period switcher reading `searchParams.period`, upgrade `/learn/gamification/pet` to use `<PetStage />` with mini stat meters)
- **Edit:** `apps/web/src/app/(student)/learn/account.css` (Add styles for `.learn-pet-stage`, `.learn-pet-bubble`, `.learn-period-tabs`, and stat meters)
- **Note:** `[[...parts]]/page.tsx` does NOT need editing — wait, let's check: does `Game` need `searchParams`? In `[[...parts]]/page.tsx`, `Game` is called as `<Game page={parts[1] || ""} />`. To keep ZERO overlap with Spec 009 on `[[...parts]]/page.tsx`, we can make the Leaderboard period switcher a clean client component `leaderboard-tabs.tsx` that fetches? No, even simpler: make `period` work cleanly OR keep `leaderboard-tabs.tsx` using a dedicated helper? Actually, in Next.js App Router, we don't want to duplicate auth/core logic! Let's let Spec 009 touch `[[...parts]]/page.tsx` ONLY for `exam/boss`, and we'll coordinate `searchParams` cleanly after 009 finishes — OR pass `period` via a client component calling `/api/...` if an endpoint exists. Better: let's add a single `period` prop to `Game` in `account.tsx` with default `"all_time"` and do the 1-line wire-up in `[[...parts]]/page.tsx` right after the subagents finish in the orchestrator verification step! That guarantees zero file collisions between parallel subagents.
