# Feature Specification: Complete Web Settings & Profile Editing (Flutter Parity)

**Feature ID:** `015-web-settings-flutter-parity`  
**Status:** Ready for implementation  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn`)  
**Flutter Reference:** `apps/jahat_app/lib/pages/student/settings.dart`, `edit_profile_page.dart`, `chat/chat_settings_page.dart`, `settings/ai_customization_page.dart`

## 1. Problem & Goal
Currently, the web settings screens in [account.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/account.tsx) are minimal placeholders:
- `/learn/settings` only exposes two bare `<select>` dropdowns (`theme`, `motion`) with no save confirmation, avatar card, cache clear, notifications toggle, or structured navigation.
- `/learn/profile/edit` lacks avatar upload/preview and two-step OTP phone number change (forcing users out to `/dashboard/settings`).
- `/learn/settings/chat` only exposes `auto`/`manual` polling and omits all privacy, read-receipt, notification, and display preferences from Flutter's `ChatSettingsPage`.
- `/learn/settings/ai` only exposes a single `voice` on/off dropdown with no language, response style, or honest explanation of browser-bound capabilities.

**Goal:** Deliver a complete, structured, Persian-first Settings suite under `/learn/settings*` and `/learn/profile/edit` matching the Flutter app's sections, polish, and UX while respecting web platform boundaries (no fake wake-word or native offline video download claims).

## 2. Information Architecture & Sections

### 2.1 Main Settings Hub (`/learn/settings`) — Mirrors `SettingsPage`
1. **Profile Header Card:** User avatar (with direct upload/change button), full name, mobile (`dir="ltr"`), grade/goal summary, and `ویرایش اطلاعات` action linking to `/learn/profile/edit`.
2. **Appearance & Accessibility (`ظاهر و دسترس‌پذیری`):**
   - Theme mode (`هماهنگ با دستگاه`, `روشن`, `تیره`) — persisted in `user.learningPreferences.theme` and applied immediately.
   - Reduced motion (`هماهنگ با دستگاه`, `کاهش حرکت`) — persisted in `user.learningPreferences.motion`.
   - Font size / reading comfort (`معمولی`, `بزرگ`) — persisted and applied inside `.student`.
3. **Notifications & Voice (`اعلان‌ها و صدا`):**
   - Web notifications toggle (`فعال`/`غیرفعال`) with explicit browser `Notification.requestPermission()` flow and honest fallback notice when blocked/unsupported.
   - In-app sound effects preference (`روشن`/`خاموش`).
4. **Communication & Security (`ارتباط و امنیت`):**
   - Link card → `/learn/settings/chat` (`تنظیمات گفتگو`: حریم خصوصی، تأییدیه خواندن و اعلان‌های پیام).
   - Link card → `/learn/settings/ai` (`تنظیمات هوش مصنوعی`: ورودی صوتی، زبان و سبک پاسخگویی).
   - Link card → `/dashboard/devices` (`دستگاه‌ها و نشست‌های فعال` — up to 3 devices / 2 simultaneous sessions).
   - Link card → `/dashboard/orders` (`سفارش‌ها و رسیدها`).
5. **Storage & Cache (`حافظه پنهان وب`):**
   - `پاک کردن حافظه پنهان` button with confirmation dialog that clears non-auth student cache (`caches` / service-worker static cache + local UI preferences cache, never wiping OTP/server data or logging out accidentally).
   - PWA install section (existing `<StudentInstall />` when supported).
6. **Account Action:** Clear `خروج از حساب` button calling existing logout flow with confirmation.

### 2.2 Edit Profile (`/learn/profile/edit`) — Mirrors `EditProfilePage`
- **Avatar Upload:** Pick image (`image/jpeg`, `image/png`, `image/webp`, validated size/type) with preview, upload progress text, and retry option on error — reusing existing avatar/upload API (`/api/user/profile` or `/api/upload`).
- **Identity & Learning Info:** Full name (`name`), grade selector/input (`grade`), learning goal (`goal`).
- **Phone Number Change (Optional OTP Flow):** Two-step mobile update reusing existing `/api/auth/send-otp` & `/api/auth/verify-otp` (with `60s` resend cooldown and Persian/Arabic digit normalization).
- **Save Feedback:** Inline Persian success/error status (`role="status"` / `aria-live="polite"`) with zero bare spinners.

### 2.3 Chat Settings (`/learn/settings/chat`) — Mirrors `ChatSettingsPage`
1. **Privacy & Security (`حریم خصوصی و امنیت`):**
   - Last seen & online status (`همه`, `مخاطبین`, `هیچ‌کس`).
   - Show phone number (`همه`, `مخاطبین`, `هیچ‌کس`).
   - Direct message permission (`همه`, `مخاطبین`, `هیچ‌کس`).
   - Group invite permission (`همه`, `مخاطبین`, `هیچ‌کس`).
   - Read receipts toggle (`تأییدیه خواندن پیام‌ها`).
2. **Sync & Refresh (`دریافت و همگام‌سازی`):**
   - Message refresh mode (`خودکار` / `دستی`).
   - Clear chat client cache button.
3. **Chat Notifications & Display (`اعلان‌ها و ظاهر گفتگو`):**
   - Message sound toggle.
   - Message preview in notifications toggle.
   - Send with Enter key toggle (`ارسال با کلید Enter`).
   - Chat font size (`کوچک`, `معمولی`, `بزرگ`).

### 2.4 AI Settings (`/learn/settings/ai`) — Web Equivalent of `AiCustomizationPage`
- **Voice Input (`ورودی صوتی در گفتگو`):** Off / Opt-in with explicit browser permission (`on`/`off`), plus live status showing whether browser supports `MediaRecorder` / `SpeechRecognition`.
- **Preferred Language (`زبان پاسخگویی و گفتار`):** `فارسی` (`fa-IR`), `انگلیسی` (`en-US`), `خودکار` (`auto`).
- **Response Style (`سبک پاسخگویی هوش مصنوعی`):** `خلاصه و سریع`, `توضیح کامل`, `گام‌به‌گام آموزشی`.
- **Honest Platform Note:** Clear concise note that offline Whisper/TinyASR model packs and background wake-word listening (`جهت بیدار`) are native-app-only features; on web, voice uses explicit push-to-talk.

## 3. Data Persistence & Security
- Store preferences inside the existing `User.learningPreferences` JSON column via server-validated Zod/allowlist rules in `save()` (`actions.ts`) — **no destructive DB migration** required.
- Validate every enum value strictly server-side; ignore unknown keys; keep `name` sanitized and max `60` chars.
- Never cache OTP, auth tokens, or private user payloads in client cache clearing logic.
- Follow existing `/learn` visual system: calm `study` mood, clean card sections, accessible `<label>` / toggle switches, inline save confirmations, `48×48 CSS px` targets, light/dark themes, RTL layout, and `prefers-reduced-motion` / `[data-motion="reduce"]`.

## 4. Acceptance Criteria
- `/learn/settings` presents grouped, mobile- and desktop-responsive cards covering Appearance, Accessibility, Notifications, Communication/Security links, Cache clear, and Logout.
- `/learn/profile/edit` supports avatar preview/upload, name/grade/goal save with inline confirmation, and optional OTP-verified phone change.
- `/learn/settings/chat` persists all privacy, read-receipt, sync, notification, and display preferences cleanly into `learningPreferences`.
- `/learn/settings/ai` persists voice consent, language, and response style with an honest web-vs-native note (no fake TinyASR downloads or wake-word claims).
- All forms show real inline saving/saved/error feedback with zero bare spinners.
- `npx.cmd tsc --noEmit` in `apps/web` passes with exit code `0`.
