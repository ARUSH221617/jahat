# Integrated student release

Follow docs/design.md, docs/gamification-ui-design.md, docs/jahat.md and the Hodhod persona guides. Use Next App Router server components with scoped moods and Persian navigation. Preserve the existing checkout and player. The player slug identifies the course, with lesson ID in the lesson query. Use the published roadmap and its synced progress. Do not copy the sample remedial dashboard or derive mastery from fabricated data.

| Journey and native destinations | Web integration | Required verification |
|---|---|---|
| 01 login, catalog | existing checkout, orders and owned courses | gateway retry, duplicate callback, bundles |
| 02–04 dashboard, learn, roadmap, player | /learn, roadmap, dashboard player | diagnostic, entitlement, gated completion, HLS |
| 05 exams, boss, result | exams and exam routes | timeout, exits, recovery, grading |
| 06 remedial, review | submitted mistakes and personal cards | duplicate creation, simultaneous recall |
| 07 chat, room, voice | chat and preferences | membership, reconnect, speech consent, moderation |
| 08 gamification, pet, leaderboard | Core profile, pet, leaderboard | ledger, cap, duels, quests |
| 10 reports | lesson and assessment history | account isolation, filters |
| 11 profile, edit, settings, notifications | student shell plus existing device and order tools | session revocation, offline privacy, installation |

Use additive review storage keyed by account and question, compare-and-set by revision. Keep credentials server-side. No paid media caching. Browser speech requires explicit interaction. Planner, downloads and guardian tools remain pending per section 3. No release until the entire section 8 checklist passes including staged rollback, performance and browser tests.

## Verification and release status

| Journey | Verified in the isolated environment | Remaining release checks |
|---|---|---|
| 01 | Sign-in resumes the requested destination. A completed zero-cost enrollment can save lesson progress. | Real gateway payment, cancel, retry and reconciliation. |
| 02–04 | Home and Roadmap render at mobile and desktop widths. Recorded lesson completion unlocks the next node and awards once on repeat visits. The lesson link reuses the existing player. | Adaptive diagnostic, validated mastery models, activity parity, private HLS and checkpoint verification across browsers. |
| 05–06 | Timed answers survive reload and expiry, private uploads require ownership, and review scheduling persists. Remediation uses finalized owned work and keeps verified lesson links available during an AI outage. | Live AI-provider output, AI-assisted written grading, live boss damage and reassessment parity. |
| 07 | Private rooms display unread counts, persist read state and send replies. The room API returns private, no-store responses. | Complete real-time transport, support escalation, moderation and private attachments. |
| 08 | Roadmap award replay is idempotent and the Gem balance respects the daily cap in the browser fixture. | Live duels, league mechanics, streak repairs, bounties and full economy parity. |
| 10–11 | Reports link to entitled lessons. Profile theme persists and the offline screen appears after disconnect. | Full device and session behavior, native parity and release-level accessibility, performance and browser coverage. |

The four student-area migrations applied over a disposable database initialized from the pre-spec Prisma schema. A clean `prisma migrate deploy` still stops on the earlier `20261230000000_add_exam_exit_events` migration because its historical chain does not create `ExamSubmission`.
