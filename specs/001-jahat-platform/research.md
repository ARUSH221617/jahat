# Phase 0 Research: Jahat Platform Technical Architecture & Decisions

**Feature**: `001-jahat-platform`  
**Status**: Completed  
**Artifact**: `specs/001-jahat-platform/research.md`

---

## 1. Adaptive HLS Video Streaming & Position Resume

### Decision
Use multi-bitrate HLS (`.m3u8` playlists with segmented `.ts` chunks) generated via `server/transcoder-worker` and hosted on S3. The video player in web (`apps/web`) leverages Video.js / Hls.js with a strict Left-to-Right (LTR) timeline seekbar. Playback progress pings the server every 15 seconds (`POST /api/v1/progress/ping`), and resumes within $\pm 1$ second upon return.

### Rationale
- Persian students operate on domestic ADSL, 4G, and LTE networks with fluctuating bandwidth. Adaptive bitrate streaming prevents rebuffering by dynamically switching between 360p, 480p, 720p, and 1080p.
- Periodic 15-second heartbeat intervals balance server load against state precision, minimizing lost watch progress if a browser tab crashes.
- Keeping the seekbar LTR aligns with universal user cognitive models for media players; mirroring a seekbar in RTL environments confuses rewind and forward semantics.

### Alternatives Considered
- *Direct MP4 Progressive Download*: Rejected due to high bandwidth waste, lack of adaptive quality switching, and inability to securely protect video stream keys.
- *WebRTC Real-Time Media*: Rejected because VOD educational lessons do not require sub-500ms latency and WebRTC infrastructure introduces excessive server complexity.

---

## 2. Curriculum Roadmap Graph & Cycle Detection

### Decision
Store the curriculum roadmap as a directed acyclic graph (DAG) in PostgreSQL:
- `RoadmapNode`: Represents conceptual milestones, video lessons, quizzes, and boss battles.
- `RoadmapEdge`: Defines prerequisite requirements (`sourceNodeId` $\rightarrow$ `targetNodeId`).
Validation uses Kahn's algorithm (topological sort) inside `server/core-api/src/modules/roadmaps/` to enforce zero circular dependencies before committing graph updates.

### Rationale
- Kahn's algorithm operates in $O(V + E)$ time complexity and directly identifies which nodes are implicated in a circular dependency, enabling clear error feedback to administrators in the visual builder.
- Persisting explicit coordinates `(x, y)` allows the visual layout designed in the admin panel to be projected directly into the student's mobile vertical zigzag path.

### Alternatives Considered
- *Strict Tree Hierarchy (Chapters & Lessons only)*: Rejected because real conceptual math learning paths require non-linear branching and multi-parent prerequisites (e.g., mastering both fractions and decimals before algebraic ratios).
- *Client-Side Only Validation*: Rejected because malicious or corrupted client payloads could compromise curriculum graph integrity in the database.

---

## 3. Real-Time AI Tutor Streaming & Artifact Canvas

### Decision
Deploy Server-Sent Events (SSE) via `POST /ai/v1/chat/stream` from `server/ai-service`. The stream sends typed event frames:
- `event: token` containing incremental text chunks.
- `event: artifact` containing structured JSON payload (type, title, language, content).
The web client (`apps/web`) uses a split-pane layout: chat conversation on the right (RTL), interactive artifact canvas (KaTeX math widgets or code sandbox) on the left.

### Rationale
- SSE runs over standard HTTP/1.1 and HTTP/2, requiring no custom handshake, proxy tunneling, or stateful socket connections on edge servers.
- Streaming responses reduce perceived latency to $< 1.5$ seconds, providing immediate feedback while the LLM generates lengthy technical derivations.

### Alternatives Considered
- *Bidirectional WebSockets*: Rejected because user queries and assistant streaming are request-response in nature; persistent bidirectional socket state introduces unnecessary complexity for chat text.
- *Polling / Long-Polling*: Rejected due to high latency, inefficient server resource utilization, and jerky token delivery.

---

## 4. Mobile Offline-First Synchronization

### Decision
The Flutter mobile application (`apps/jahat_app`) writes progress, completed quizzes, and notes to local SQLite tables (`sqflite_common_ffi`) first. Mutations are appended to an internal `sync_queue` table with monotonic sequence IDs and status flags. When the device transitions online, a background worker pushes batches to `POST /api/v1/sync/batch`.

### Rationale
- Guarantees seamless learning continuity during internet outages.
- Server validates timestamps and applies idempotent upserts. In conflict scenarios, server state prevails, but the local device queue ensures student exam answers and completed milestones are never discarded.

### Alternatives Considered
- *Online-Only Architecture*: Rejected because mobile students frequently experience transient network loss while commuting or in rural areas.
- *CRDT-Based Decentralized Sync*: Rejected as an over-engineered abstraction (violating Constitution Principle V - YAGNI) for predominantly single-user educational progress records.

---

## 5. Zero-Mock Policy State Architecture

### Decision
In `apps/jahat_app`, all Riverpod providers and views wrap asynchronously loaded entities in an `AsyncValue` pattern with strict mapping to 4 visual states:
1. **Loading**: Customized `Shimmer` skeleton matching screen component geometry.
2. **Empty**: Illustrated empty state with Persian call-to-action button.
3. **Error**: User-friendly Persian explanation, error badge, and "تلاش مجدد" retry button.
4. **Offline**: Cached SQLite records displayed with a warning banner indicating offline mode.

### Rationale
- Eliminates jarring spinners, unstyled layout shifts, and silent blank screens.
- Enforces consistent quality across every screen before production release.
