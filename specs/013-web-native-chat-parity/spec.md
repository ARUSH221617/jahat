# Feature Specification: Full Flutter-Parity Chat in Web Portal (`/learn/chat`)

**Feature ID:** `013-web-native-chat-parity`  
**Status:** Ready for implementation  
**Target App:** `apps/web` (`apps/web/src/app/(student)/learn` + `apps/web/src/app/api/learn/chat/**`)  
**Backend Authority:** `server/core-api/src/modules/chat/chat.routes.ts`  
**Flutter Reference:** `apps/jahat_app/lib/pages/chat/chat_list_page.dart`, `chat_room_page.dart`, `chat_settings_page.dart`

## 1. Problem & Goal
Currently, the web student chat under `/learn/chat` has two major gaps compared to the Flutter app:
1. **Wrong AI routing:** Both the pinned `گفتگو با هدهد` button and every `item.isAi` room in [chat.tsx](file:///d:/arush/jahat/apps/web/src/app/(student)/learn/chat.tsx) navigate outside the student area to the global site agent (`/chat` and `/chat/:roomId`) instead of staying inside `/learn/chat/:roomId` using `core-api`'s unified chat module.
2. **Missing Flutter chat capabilities:** Web currently supports basic text send/reply and 8-second polling, while displaying `"پیوست این پیام در وب در دسترس نیست."` for every non-text message and omitting category tabs, search, new conversation creation, attachments, voice messages, markdown rendering, message actions, and streaming AI turns.

**Goal:** Deliver a complete, Telegram-style multi-channel chat experience directly inside `/learn/chat` matching the Flutter app's capabilities and powered exclusively by the existing `server/core-api` `/api/v1/chat/*` backend.

## 2. Backend Capabilities Available (Existing `core-api`)
From [chat.routes.ts](file:///d:/arush/jahat/server/core-api/src/modules/chat/chat.routes.ts):
- Rooms: `GET /rooms`, `POST /rooms`, `DELETE /rooms/:roomId`
- Messages: `GET /rooms/:roomId/messages`, `POST /rooms/:roomId/messages`, `DELETE /rooms/:roomId/messages/:messageId`, `DELETE /rooms/:roomId/messages`, `POST /messages/:messageId/read`
- AI in-room & streaming: `POST /rooms/:roomId/turn`, `POST /stream`, `GET /stream`, `GET /stream/:sessionId`, `PATCH /stream/:sessionId`, `DELETE /stream/:sessionId`
- Attachments & media: `POST /upload`
- Lookup / contacts: `GET /users/lookup`, `GET /contacts`, `POST /contacts/sync`, `DELETE /contacts`

## 3. Complete Web User Flow & Feature Parity

### 3.1 Chat List Sidebar (`/learn/chat`)
- **Stop routing to global `/chat`:** Remove all `<Link href="/chat">` and `<Link href="/chat/:id">` links from `/learn/chat`. All rooms (including `isAi`) open strictly inside `/learn/chat/:roomId`.
- **Category Tabs:** Filter rooms using the same 6 tabs as Flutter:
  - `همه` (`all`)
  - `گروه‌ها` (`group`)
  - `خصوصی` (`direct`)
  - `کانال‌ها` (`channel`)
  - `پشتیبانی` (`support`)
  - `دستیار AI` (`ai`)
- **Live Room Search:** Filter by title, subtitle, and last message snippet.
- **New Chat / AI Thread Action:** Create a new AI room (`گفتگو با هدهد` via `POST /rooms`) or start a direct/support chat (`GET /users/lookup` + `POST /rooms`) without leaving `/learn/chat`.
- **Room Metadata:** Unread badge count (live-updated), last message preview, Persian timestamp, delivery/read state indicators, and room-type icon.

### 3.2 Chat Room (`/learn/chat/:roomId`)
- **In-room AI & Streaming:** When `room.isAi` is true, send user prompts and stream assistant responses in-place via `POST /rooms/:roomId/turn` / `/stream`, showing typing/streaming indicator, stop/cancel button, retry on error, and safe Markdown + KaTeX (`dir="ltr"`) rendering for AI messages.
- **Attachments & Media Rendering:**
  - Upload permitted images, documents, audio/voice notes, and videos via a thin authenticated BFF route proxying `POST /upload`.
  - Validate file size/MIME type server-side; isolate storage access per user/room authorization.
  - Render inline image preview (with accessible lightbox viewer), HTML5 `<audio>` player for voice messages, `<video>` preview, and safe download link for documents (replacing `"پیوست این پیام در وب در دسترس نیست."`).
- **Voice Message Recording:** Opt-in browser `MediaRecorder` voice note recording (only after explicit click & browser permission) with live duration timer (`dir="ltr"`), cancel/send controls, and fallback to speech-to-text or text input if denied/unsupported. Never record silently.
- **Real-time & Catch-up:** Prefer WebSocket/SSE stream where supported by deployment, with automatic cursor-based reconnect catch-up (`?after=...`) so no messages are missed or duplicated (`clientMessageId` idempotency).
- **In-room UX Parity:**
  - Reply preview & jump-to-replied-message.
  - Message search bar inside the open room.
  - Floating scroll-to-bottom button when scrolled up (`> 220px`).
  - Delete own message (`DELETE /rooms/:roomId/messages/:messageId`) and clear/leave room options behind an accessible confirmation dialog.
  - Room info drawer/panel (room type, subtitle, members/actions).
  - Read-only enforcement for channels where `canWrite === false`.
  - Pending, sent, failed + retry states for outgoing messages.

### 3.3 Responsive Layout
- **Desktop (`>= 900px`):** Split-pane Telegram-style layout — room list sidebar on the RTL start side + active room on the end side.
- **Mobile (`< 900px`):** Master-detail full-screen room list pushing into full-screen `/learn/chat/:roomId` with back button and keyboard-safe sticky composer.

## 4. Security, Privacy & Guardrails
- **Room membership authorization:** Every BFF route (`/api/learn/chat/**`) must verify session, reject guest accounts, and forward `x-user-id` only from the verified server session to `core-api`.
- **Private attachment safety:** Never expose raw unauthenticated bucket URLs for private room attachments; sanitize rendered Markdown (no raw HTML/XSS); validate MIME/size on upload.
- **Distinct AI vs Human identity:** Clearly label AI/Hodhod messages with a distinct badge and sender identity.
- **No global site agent leakage:** `/learn/chat` must never navigate into or embed the marketing/global site `/chat` agent.
- **Accessibility & RTL:** `48×48 CSS px` minimum tap targets, `role="log"` live message region, `dir="auto"` message bodies with `dir="ltr"` isolation for code/math/timers, `prefers-reduced-motion` and `[data-motion="reduce"]` respected, and full 4-state coverage (loading skeleton, empty, error with retry, offline banner).

## 5. Acceptance Criteria
- Opening `گفتگو با هدهد` or any AI room from `/learn/chat` stays inside `/learn/chat/:roomId` and streams real responses from `core-api`.
- Zero links to `/chat` or `/chat/:roomId` remain inside `apps/web/src/app/(student)/learn/chat.tsx` or related student chat components.
- All 6 category tabs, room search, and creating a new AI/support room work with real backend persistence.
- Non-text attachments (image, document, audio/voice, video) upload and render inline in the web room without placeholder warnings.
- Voice recording requests explicit permission, shows live timer, and falls back gracefully when denied/unsupported.
- Outgoing messages deduplicate via `clientMessageId`, handle failure with retry, and synchronize read receipts.
- Mobile and desktop RTL layouts, light/dark themes, and `npx.cmd tsc --noEmit` pass cleanly.
