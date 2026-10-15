# Flutter State Handling & Zero-Mock Shimmer Policy

These rules provide strict behavioral guardrails for managing UI loading and empty states across `apps/jahat_app`.

## 1. Layout-Matched Shimmer Loading (§8 Zero-Mock Policy)

### Constraint
Never render a bare `CircularProgressIndicator()` in screen bodies, cards, or viewport areas. Every page must use a layout-matched shimmer skeleton.

### Guard Pattern
* **Rule**: When data is loading (`isLoading && data == null`), return the corresponding `LoadingState` constructor:
  * Dashboard: `LoadingState.dashboard()`
  * Lists (Exams, Quizzes, Notifications, Downloads): `LoadingState.list(itemCount: ..., itemHeight: ...)`
  * Grids (Course catalog): `LoadingState.grid(itemCount: ...)`
  * Roadmap: `LoadingState.roadmap()`
  * Leaderboard: `LoadingState.leaderboard()`
  * Profile & Settings: `LoadingState.profile()`
  * Reports & Charts: `LoadingState.reports()`
  * Exam questions & Boss battles: `LoadingState.exam()`
  * Remedial & Exam Reports: `LoadingState.remedial()`
  * Skill Tree: `LoadingState.skillTree()`

## 2. Network Image Loading Placeholders

### Constraint
Do not use a `CircularProgressIndicator` as the default placeholder for network images.
### Guard Pattern
* Always supply `JahatSkeleton` matching the destination width, height, and border radius.

## 3. Button Action Spinners

### Constraint
Buttons triggering asynchronous tasks must not display unconstrained or stretching spinners.
### Guard Pattern
* Wrap button loading indicators in a fixed size:
  ```dart
  SizedBox(
    width: 20,
    height: 20,
    child: CircularProgressIndicator(strokeWidth: 2.0, color: Colors.white),
  )
  ```

