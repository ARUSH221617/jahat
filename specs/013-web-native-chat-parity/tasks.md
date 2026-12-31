# Tasks: Full Flutter-Parity Chat in Web Portal

- [x] T001 Extend `apps/web/src/app/(student)/learn/chat-types.ts` with attachment metadata, AI sender flags, voice duration, and client delivery state (`pending | sent | failed`).
- [x] T002 Create authenticated BFF route handlers under `apps/web/src/app/api/learn/chat/` for `rooms`, `rooms/[roomId]`, `rooms/[roomId]/messages/[messageId]`, `rooms/[roomId]/turn` (streaming AI), `upload` (MIME/size validated), and `lookup`.
- [x] T003 Create `apps/web/src/app/(student)/learn/chat-sidebar.tsx` with 6 category tabs, search input, unread counters, and new AI/direct/support chat creation dialog.
- [x] T004 Update `apps/web/src/app/(student)/learn/chat.tsx` to remove all links to global `/chat` and `/chat/:roomId`, routing every room including `isAi` inside `/learn/chat/:roomId`.
- [x] T005 Update `apps/web/src/app/(student)/learn/chat-room.tsx` to render attachments (image lightbox, audio/voice player, video, documents), safe AI Markdown + LTR code/math, in-room AI streaming with stop/retry, in-room search, scroll-to-bottom button, delete/clear confirmation dialogs, room info sheet, and failed-message retry.
- [x] T006 Update `apps/web/src/app/(student)/learn/composer.tsx` to add attachment uploads via `/api/learn/chat/upload` and explicit-consent `MediaRecorder` voice note recording with text/STT fallback.
- [x] T007 Update `apps/web/src/app/(student)/learn/chat.css` for all new chat controls with RTL/LTR isolation, `48×48px` targets, light/dark themes, and reduced-motion rules.
- [x] T008 Verify zero global `/chat` links remain in `(student)/learn`, run `npx.cmd tsc --noEmit` in `apps/web`, and test auth/upload/AI-streaming/mobile/desktop flows.
