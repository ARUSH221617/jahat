# Implementation Plan: Full Flutter-Parity Chat in Web Portal

**Spec:** [spec.md](./spec.md)

## Phase 1 — BFF API Layer (`apps/web/src/app/api/learn/chat/**`)
Keep all `core-api` communication behind authenticated Next.js Route Handlers (using `INTERNAL_SERVICE_KEY` + verified session `user.id`):
- **Existing:** `GET /api/learn/chat/[roomId]/route.ts` (cursor message pagination)
- **Add:**
  - `apps/web/src/app/api/learn/chat/rooms/route.ts` (`GET` list with category/search, `POST` create AI/direct/support room)
  - `apps/web/src/app/api/learn/chat/rooms/[roomId]/route.ts` (`DELETE` room)
  - `apps/web/src/app/api/learn/chat/rooms/[roomId]/messages/[messageId]/route.ts` (`DELETE` message)
  - `apps/web/src/app/api/learn/chat/rooms/[roomId]/turn/route.ts` (`POST` AI turn + streaming passthrough via `TransformStream` / SSE)
  - `apps/web/src/app/api/learn/chat/upload/route.ts` (`POST` multipart attachment upload with MIME/size validation proxied to `core-api` `/api/v1/chat/upload`)
  - `apps/web/src/app/api/learn/chat/lookup/route.ts` (`GET` user/contact lookup)

## Phase 2 — Sidebar, AI Routing Fix & Room Creation
- **Edit:** `apps/web/src/app/(student)/learn/chat.tsx`
  - Remove every link to `/chat` and `/chat/:roomId`; route all rooms (including `isAi`) to `/learn/chat/${room.id}`.
- **Create:** `apps/web/src/app/(student)/learn/chat-sidebar.tsx` (client component)
  - 6 category tabs (`همه`, `گروه‌ها`, `خصوصی`, `کانال‌ها`, `پشتیبانی`, `دستیار AI`).
  - Instant search input.
  - New conversation modal/drawer (`گفتگو با هدهد` AI room + user/support lookup).
  - Unread badge updates & room type badges.

## Phase 3 — Rich Chat Room, Attachments, Voice & AI Streaming
- **Edit:** `apps/web/src/app/(student)/learn/chat-types.ts`
  - Extend `ChatMessage` with `attachmentUrl`, `attachmentName`, `attachmentMime`, `durationSeconds`, `waveform`, `isAi`, `status` (`pending | sent | failed`), and `clientMessageId`.
- **Edit:** `apps/web/src/app/(student)/learn/chat-room.tsx`
  - Render inline attachments (`<img>` + lightbox, `<audio>` voice player, `<video>`, safe document link).
  - Safe Markdown rendering for AI messages (with `dir="ltr"` code/math blocks and no raw HTML).
  - In-room AI streaming flow when `room.isAi === true` (stop/retry controls).
  - In-room message search bar, scroll-to-bottom button, delete message / clear history confirmation dialog, room info drawer, and retryable failed messages.
- **Edit:** `apps/web/src/app/(student)/learn/composer.tsx`
  - Add file/media attachment picker (`image/*`, `video/*`, `audio/*`, PDF/DOC) with upload progress state.
  - Add `MediaRecorder` push-to-record voice message mode (explicit permission, live `dir="ltr"` duration, cancel/send) with graceful fallback to existing speech-to-text / text input.
- **Edit:** `apps/web/src/app/(student)/learn/chat.css`
  - Styles for category tabs, search bar, new-chat sheet, attachment cards, image lightbox, audio player, AI message badges, markdown/code blocks, scroll-to-bottom button, and mobile full-screen polish.

## Phase 4 — Verification
- TypeScript check (`npx.cmd tsc --noEmit` in `apps/web`).
- Confirm zero `/chat` global-agent links remain in `(student)/learn`.
- Verify room authorization (`401`/`403`/`404`), upload validation, AI streaming error recovery, RTL/LTR isolation, dark/light themes, and mobile/desktop layouts.
