# Jahat Platform Master Specifications Index

This directory contains the unified engineering, security, UI/UX, and architectural specifications for the Jahat Educational Platform.

---

## Specification Documents Directory

1. **[Monorepo & System Structure](../structure.md)**
   - Monorepo package topology (`pnpm` + `Turborepo`), service boundaries, port mappings, and data flow.
2. **[Code Guidelines](./code-guidelines.md)**
   - TypeScript/Node standards, Dart/Flutter Clean Architecture, Prisma rules, Redis safety handlers, and YAGNI conventions.
3. **[Security Guidelines](./security-guidelines.md)**
   - Role-Based Access Control (RBAC), dynamic permissions, media path isolation (`${userId}/*`), proxy middleware, and inter-service authentication.
4. **[UI Guidelines](./ui-guidelines.md)**
   - Tailwind CSS v4 OKLCH tokens, Samsung One UI 6.x squircles, Living World palette, IRANSans/IRANYekan typography, and RTL rules.
5. **[UX Guidelines](./ux-guidelines.md)**
   - LMS distraction-free lesson experience, 10s auto-advance countdown, video player ergonomics, Duolingo-style roadmaps, and WCAG 2.2 AA accessibility.
6. **[Role UI/UX Flows](./role-ui-ux-flows.md)**
   - Comprehensive journey maps for User (Guest), Student (Enrolled), Admin, Writer, and Super Writer.
7. **[Role Technical Logic Flows](./role-logic-flows.md)**
   - Sequence diagrams, database transactions, state machines, and background queues for all 5 roles.
8. **[Unified Design Specification](../design.md)**
   - Master canonical design document synthesizing web, mobile, admin cockpit, and LMS lesson redesign into a single file.
9. **[API & Request Guidelines](./api-and-requests-guidelines.md)**
   - REST endpoints, OpenAPI 3.0 specs, response envelopes, pagination, date formats, and SSE streaming protocols.
