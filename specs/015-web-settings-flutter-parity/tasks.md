# Tasks: Complete Web Settings & Profile Editing

- [x] T001 Inspect existing `/api/user/profile`, `/api/upload`, `/api/auth/send-otp`, and `/api/auth/verify-otp` request/response shapes.
- [x] T002 Expand `save()` validation and allowlist in `apps/web/src/app/(student)/learn/actions.ts` for all general, chat, and AI preferences (no destructive DB migration).
- [x] T003 Create `apps/web/src/app/(student)/learn/settings-forms.tsx` with `useActionState` inline save feedback, avatar upload/retry, optional OTP phone update with 60s cooldown, browser notification permission helper, and cache-clear confirmation dialog.
- [x] T004 Upgrade `/learn/settings`, `/learn/profile/edit`, `/learn/settings/chat`, and `/learn/settings/ai` in `apps/web/src/app/(student)/learn/account.tsx`.
- [x] T005 Add structured card/switch/avatar/feedback styles in `apps/web/src/app/(student)/learn/account.css` (light/dark, RTL, `48×48px` targets, reduced motion).
- [x] T006 Optionally apply `data-font-size` in `apps/web/src/app/(student)/learn/shell.tsx` / `layout.tsx`.
- [x] T007 Run `npx.cmd tsc --noEmit` in `apps/web` and confirm zero errors.
