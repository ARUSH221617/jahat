# Implementation Plan: Complete Web Settings & Profile Editing

**Spec:** [spec.md](./spec.md)

## File Changes
- **Edit:** `apps/web/src/app/(student)/learn/actions.ts`
  - Expand `save()` allowlist & strict value validation for:
    - Profile: `name`, `grade`, `goal`
    - General: `theme` (`system|light|dark`), `motion` (`system|reduce`), `fontSize` (`sm|md|lg`), `soundEffects` (`on|off`), `notifications` (`on|off`)
    - Chat: `chat` (`auto|manual`), `chatLastSeen`, `chatPhoneVisibility`, `chatDirectPrivacy`, `chatGroupInvite` (`everyone|contacts|nobody`), `chatReadReceipts` (`on|off`), `chatSound` (`on|off`), `chatPreview` (`on|off`), `chatEnterToSend` (`on|off`), `chatFontSize` (`sm|md|lg`)
    - AI: `voice` (`on|off`), `aiLanguage` (`fa-IR|en-US|auto`), `aiStyle` (`concise|detailed|step_by_step`)
  - Return `{ ok: boolean; savedAt?: string; error?: string }` or keep compatible form-action signature for `useActionState`.
- **Create:** `apps/web/src/app/(student)/learn/settings-forms.tsx` (client components using `useActionState` for inline saving/saved/error feedback, cache clear dialog, browser notification permission toggle, and avatar upload + optional OTP mobile change).
- **Edit:** `apps/web/src/app/(student)/learn/account.tsx`
  - Upgrade `/learn/settings`, `/learn/profile/edit`, `/learn/settings/chat`, and `/learn/settings/ai` to render grouped, accessible Flutter-parity cards using `<SettingsForms />`.
- **Edit:** `apps/web/src/app/(student)/learn/account.css`
  - Clean card-section, switch-row, avatar-upload, privacy-select, inline-toast, and danger-action styles with `48×48px` targets, light/dark support, RTL layout, and reduced-motion guards.
- **Edit:** `apps/web/src/app/(student)/learn/shell.tsx` (minimal 1-line addition if needed to pass `data-font-size={prefs.fontSize}`).

## Verification
- Inspect existing `/api/user/profile`, `/api/upload`, `/api/auth/send-otp`, and `/api/auth/verify-otp` before wiring avatar/OTP controls so zero mismatched payload keys are used.
- Run `npx.cmd tsc --noEmit` in `apps/web`.
