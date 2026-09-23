# Jahat Mobile — «جهان زنده» (Living World Arcade)
## System UI Design Specification & Implementation Handbook

**Version:** 1.0
**Applies to:** `apps/jahat_app/`
**Supersedes:** Section 2 & 3 of `design-mobile.md` (visual/UX layer only — architecture, data flow, and Zero-Mock policy remain authoritative)
**Status:** Ready for implementation

---

## 0. How To Read This Document

This document is **normative**. Sections 1–4 define the contract. Sections 5–12 define the implementation. Section 13 is the QA gate.

Anything not specified here falls back to `design-mobile.md`. Where the two conflict on **visual or interaction** matters, **this document wins**. Where they conflict on **architecture, networking, or persistence**, `design-mobile.md` wins.

> **Non-negotiable:** the Zero-Mock Policy. Every screen in this document must ship designed **Loading / Empty / Error / Offline** states before it ships a happy path.

---

## 1. Design Philosophy

### 1.1 The One-Sentence Thesis

> **Jahat is a place you travel through, not an app you operate.**

The student is not "completing lessons." They are crossing a world, training a companion, and defeating the subjects that have been defeating them.

### 1.2 Five Pillars

| # | Pillar | What it means concretely |
| :-- | :--- | :--- |
| **P1** | **The World Persists** | The roadmap, the pet, the skill tree, and the leaderboard share one continuous fiction. A gem earned in a boss battle is the same gem spent in the skill tree. No decorative-only currencies. |
| **P2** | **The Companion Is Always There** | The mascot is docked in every screen, reacts to real state, and never speaks in generic copy. It is the emotional through-line. |
| **P3** | **Study Is Calm, Conflict Is Loud** | Reading, chat, and analytics use a quiet light surface. Video, boss battle, and exams use a dark arena surface. Mood is the primary spatial signal. |
| **P4** | **Progress Is Physical** | Nodes are places, not checkmarks. Weaknesses are monsters, not percentages. Mastery is evolution, not a bar. |
| **P5** | **Discipline Over Decoration** | The arcade metaphor earns its keep only if every element maps to a real backend state. If it's decorative, it's cut. |

### 1.3 Anti-Patterns (Explicitly Banned)

- ❌ Confetti for non-achievements (opening a screen, sending a chat message)
- ❌ Mascot speaking in system voice ("Error: Network failed")
- ❌ Locked content that isn't actually locked by backend state
- ❌ Fake progress bars, fake streak flames, fake level numbers
- ❌ More than **one** simultaneous full-screen animated effect
- ❌ Gold used for anything that is not a reward or a currency

---

## 2. The Mood System (Architecture)

This is the load-bearing idea. **Do not build three apps. Build one app with three moods.**

### 2.1 Mood Definitions

| Mood | Purpose | Surfaces | Duration Feel |
| :--- | :--- | :--- | :--- |
| **`study`** | Text-dense, analytical, long sessions | Roadmap list view, readings, chat, remedial heatmap, exam results, settings | Hours |
| **`arena`** | Short, intense, high-stakes | Interactive video player, boss battle, final exam, in-video quizzes | 5–45 min |
| **`world`** | Expressive, celebratory, identity | Pet sanctuary, skill tree, leaderboard, mascot interactions, level-up, onboarding | 1–10 min |

### 2.2 Mood Is A ThemeExtension, Not A Theme

`JahatColors` (from `design-mobile.md`) stays **exactly as specified**. The mood layer *derives* from it.

```dart
// apps/jahat_app/lib/config/theme/jahat_mood.dart

enum JahatMood { study, arena, world }

@immutable
class JahatMoodTheme extends ThemeExtension<JahatMoodTheme> {
  final JahatMood mood;

  /// Base surface for this mood.
  final Color surface;
  final Color surfaceElevated;
  final Color surfaceSunken;

  /// Text on surface.
  final Color onSurface;
  final Color onSurfaceMuted;

  /// The single "emitting light" color for this mood.
  final Color glow;
  final Color glowSoft;      // 12–20% alpha of glow

  /// Hairline / border.
  final Color outline;

  /// Ambient tint applied to the world layer (biome).
  final Color ambient;
  final double ambientOpacity; // 0.0 – 0.14, never higher

  /// Elevation strategy for this mood.
  final JahatElevation elevation;

  /// Motion budget multiplier. 1.0 = full, 0.4 = restrained.
  final double motionScale;

  const JahatMoodTheme({ /* ... */ });

  @override
  JahatMoodTheme copyWith({ /* ... */ }) { /* ... */ }

  @override
  JahatMoodTheme lerp(ThemeExtension<JahatMoodTheme>? other, double t) { /* ... */ }
}

enum JahatElevation {
  /// Flat: borders carry hierarchy. Used by `study`.
  hairline,
  /// Emissive: glow + soft ambient shadow. Used by `arena`.
  emissive,
  /// Tactile: chunky 2-layer shadow, toy-like. Used by `world`.
  tactile,
}
```

### 2.3 Mood Presets

```dart
// apps/jahat_app/lib/config/theme/mood_presets.dart

const moodStudyLight = JahatMoodTheme(
  mood: JahatMood.study,
  surface:          JahatColors.background,      // #F8FDFE
  surfaceElevated:  JahatColors.card,            // #FFFFFF
  surfaceSunken:    JahatColors.muted,           // #E8F4F9
  onSurface:        JahatColors.foreground,      // #02141B
  onSurfaceMuted:   JahatColors.mutedForeground, // #516770
  glow:             JahatColors.accent,          // #FFCB00
  glowSoft:         Color(0x1FFFCB00),
  outline:          JahatColors.border,          // #D7E4E9
  ambient:          JahatColors.primary,
  ambientOpacity:   0.00,                        // study = no ambience
  elevation:        JahatElevation.hairline,
  motionScale:      0.55,
);

const moodArenaLight = JahatMoodTheme( /* arena with light scaffold for rare daytime use */ );

const moodArenaDark = JahatMoodTheme(
  mood: JahatMood.arena,
  surface:          JahatColors.backgroundDark,  // #01070B
  surfaceElevated:  JahatColors.cardDark,        // #101D22
  surfaceSunken:    Color(0xFF000407),
  onSurface:        JahatColors.foregroundDark,  // #F5F9FB
  onSurfaceMuted:   JahatColors.mutedForegroundDark, // #839298
  glow:             JahatColors.accentDark,      // #FFD95A
  glowSoft:         Color(0x2EFFD95A),
  outline:          Color(0x1AFFFFFF),
  ambient:          Color(0xFF2D38C8),
  ambientOpacity:   0.08,
  elevation:        JahatElevation.emissive,
  motionScale:      1.00,
);

const moodWorldLight = JahatMoodTheme(
  mood: JahatMood.world,
  surface:          JahatColors.background,
  surfaceElevated:  JahatColors.card,
  surfaceSunken:    JahatColors.muted,
  onSurface:        JahatColors.foreground,
  onSurfaceMuted:   JahatColors.mutedForeground,
  glow:             JahatColors.accent,
  glowSoft:         Color(0x33FFCB00),
  outline:          JahatColors.border,
  ambient:          JahatColors.primary,
  ambientOpacity:   0.06,   // biome tint overrides per unit
  elevation:        JahatElevation.tactile,
  motionScale:      1.00,
);
```

### 2.4 Mood Resolution Rules

Mood is **route-derived by default**, **overridable by state**.

```dart
// apps/jahat_app/lib/config/providers/mood_provider.dart

final routeMoodProvider = Provider<JahatMood>((ref) {
  final path = ref.watch(currentRoutePathProvider);

  return switch (path) {
    '/player' || '/player/:id'           => JahatMood.arena,
    '/exam/boss' || '/exam/boss/:id'     => JahatMood.arena,
    '/exam/final/:id'                    => JahatMood.arena,
    '/exam/result/:id'                   => JahatMood.study,
    '/pet' || '/skill-tree' || '/leaderboard'
                                         => JahatMood.world,
    '/remedial' || '/chat' || '/roadmap' => JahatMood.study,
    _                                    => JahatMood.study,
  };
});

/// Explicit override — e.g. a level-up modal inside a study route.
final moodOverrideProvider = StateProvider<JahatMood?>((ref) => null);

final activeMoodProvider = Provider<JahatMood>((ref) {
  return ref.watch(moodOverrideProvider) ?? ref.watch(routeMoodProvider);
});
```

**Override rules:**
- Overrides are **stack-based**, not a single value, so a level-up modal inside a boss battle can push `world`, then pop back to `arena`.
- Overrides **must** be popped in `dispose()`. Use a `MoodScope` widget, never manual `setState`.
- Maximum **one** mood override active at a time in the widget tree.

```dart
// apps/jahat_app/lib/widgets/mood/mood_scope.dart
class MoodScope extends ConsumerStatefulWidget {
  final JahatMood mood;
  final Widget child;
  // pushes on initState, pops on dispose
}
```

### 2.5 Mood Transition

Mood changes animate over **250ms** with `Curves.easeInOutCubic`.

- **Color / surface:** always animated.
- **Elevation strategy:** swapped at `t = 0.5` (a shadow can't lerp into a hairline meaningfully).
- **Ambient tint:** animated opacity only.
- **If `MediaQuery.disableAnimations` is true:** instant swap, no exception.

⚠️ **Never** trigger a mood transition while the boss battle HP bars are animating. Queue it.

---

## 3. Token Extensions For The World Mood

These are **additive**. They do not replace `JahatColors`. All additions live in `app_colors.dart` as a separate `JahatWorldColors` class.

### 3.1 Reward & Currency Tokens

| Token | Value | Role |
| :--- | :--- | :--- |
| `xp` | `#FFCB00` / `#FFD95A` | XP fill, XP numerals |
| `xpTrack` | `#E8F4F9` / `#071318` | XP bar background |
| `gem` | `#2D38C8` / `#4B64D9` | Skill-tree currency, gem drops |
| `gemAlt` | `#7A5BD9` | Gem secondary facet (gradient only) |
| `streak` | `#FF8A3D` | Streak flame, streak multiplier |
| `streakCold` | `#516770` / `#839298` | Broken streak / inactive flame |
| `starFilled` | `#FFCB00` / `#FFD95A` | Earned stars |
| `starEmpty` | `#D7E4E9` / `#2A3A42` | Unearned star socket |
| `masteryCritical` | `#C53637` / `#A12F2F` | `criticalWeakness` |
| `masteryPractice` | `#FF8A3D` | `needsPractice` |
| `masteryCompetent` | `#2D38C8` / `#4B64D9` | `competent` |
| `masteryMastered` | `#1F9D6B` | `mastered` |

> **Note:** `masteryMastered` green is a **new** token, required because the base palette has no success color. It is scoped to mastery and pet-health contexts only. Do not use it for generic "success" toasts — use `primary` for those.

### 3.2 Arena Tokens

| Token | Value | Role |
| :--- | :--- | :--- |
| `bossHp` | `#C53637` → `#A12F2F` | Boss health gradient |
| `playerHp` | `#1F9D6B` | Player health |
| `playerShield` | `#4B9DD9` | Shield arc, hex ring |
| `combo` | `#FFCB00` | Combo multiplier numeral |
| `damageDealt` | `#FFD95A` | Floating damage numbers |
| `damageTaken` | `#FF6B6B` | Floating damage taken |
| `arenaFloor` | `#0A1218` | Arena ground plane |
| `arenaVignette` | `#000000` @ 0–60% | Edge darkening |
| `vulnerable` | `#FF3D6E` | Boss weak-point pulse |

### 3.3 Geometry Extensions

Existing radii are unchanged and **mandatory** (`design-mobile.md §2.3`). World-mood additions:

| Token | Value | Role |
| :--- | :--- | :--- |
| `radiusNode` | `999` | Roadmap node (always circular) |
| `radiusArenaPanel` | `14` | HUD panels (= `radiusXl`) |
| `radiusTile` | `14` | Biome tiles, pet rooms |
| `strokeHairline` | `1.0` | `study` borders |
| `strokeBold` | `2.5` | `world` outlines, `arena` HUD |
| `strokeHud` | `3.0` | HP / shield rings |
| `touchMin` | `48` | **Hard floor.** No interactive element below this. |

### 3.4 Spacing Scale

Use a strict 4pt grid. Named tokens in `app_dimensions.dart`:

```
space2   =  2    space12 = 12    space32 = 32
space4   =  4    space16 = 16    space48 = 48
space6   =  6    space20 = 20    space64 = 64
space8   =  8    space24 = 24    space96 = 96
```

**Never** use raw numbers in widgets. `EdgeInsets.all(13)` is a bug.

### 3.5 Typography Extensions

Base families and scale from `design-mobile.md §2.2` are unchanged. World-mood additions:

| Style | Family | Size / Weight | Line Height | Use |
| :--- | :--- | :--- | :--- | :--- |
| `xpNumeral` | IRANYekan | 20 / Bold | 1.2 | XP counters, combo multiplier |
| `hudNumeral` | IRANYekan | 36 / Black | 1.0 | Damage numbers, level-up |
| `biomeTitle` | IRANYekan | 24 / Bold | 1.4 | Biome / unit names |
| `nodeLabel` | IRANSans | 12 / Medium | 1.5 | Under map nodes |
| `petStatLabel` | IRANSans | 11 / Regular | 1.6 | Happiness / Hunger / Energy |
| `codeMono` | Monospace | 13 / Regular | 1.5 | Formulas, timecodes |

**Persian numerals are mandatory** in: XP, level, streak, combo, HP, damage, score, percentile, gem count, leaderboard rank.
**Latin numerals are mandatory** in: video timecodes (`04:12`), file sizes, tracking codes, formula subscripts.

This is a hard rule. Mixed usage in one widget is a bug.

### 3.6 Motion Tokens

```dart
// apps/jahat_app/lib/config/theme/app_motion.dart

class JahatMotion {
  // Durations (ms) — multiply by moodTheme.motionScale
  static const instant   =  90;
  static const fast      = 160;
  static const standard  = 240;
  static const moderate  = 360;
  static const slow      = 600;
  static const cinematic = 900;

  // Curves
  static const enter   = Curves.easeOutCubic;
  static const exit    = Curves.easeInCubic;
  static const spring  = Curves.easeOutBack;      // overshoot, use ≤ 1.06 scale
  static const settle  = Curves.easeInOutCubic;
  static const ambient = Curves.easeInOutSine;    // loops only

  // Stagger
  static const staggerStep = 60;
}
```

**Motion budget per screen:**
- `study` mood: max **2** animated properties simultaneously
- `world` mood: max **6**
- `arena` mood: max **10**, but only **1** full-screen effect
- **Any** continuous loop must respect `motionScale == 0` (reduce-motion) → freeze at a static frame, do not remove the element.

---

## 4. The Mascot System

**This is the highest-risk, highest-reward component.** Budget accordingly.

### 4.1 Format

- **Authoring tool:** Rive (`.riv`), single file with a state machine.
- **Fallback:** if Rive fails to load, render a static PNG set with a cross-fade. **Never** render nothing.
- **Size budget:** ≤ 180 KB for the full `.riv`.
- **Rendering:** one `RiveAnimation` instance per screen maximum. The docked companion is a **shared** overlay, not per-screen.

### 4.2 Dock Positions

| Position | Where | Size | Behavior |
| :--- | :--- | :--- | :--- |
| `dockCorner` | Roadmap, chat, remedial | 64dp | Idle loop, reacts to events |
| `dockFull` | Pet sanctuary | Full screen | Fully interactive |
| `dockArena` | Boss battle | 96dp, bottom-left | Combat stance, hit reactions |
| `dockHidden` | Video player (fullscreen), exam in progress | — | Suppressed |

Dock visibility is controlled by the route, via `mascotDockProvider`.

### 4.3 State Machine — Canonical States

| State | Trigger | Loops? | Auto-exit |
| :--- | :--- | :--- | :--- |
| `idle` | default | ✅ 4s | — |
| `idleTired` | session > 45 min | ✅ 4s | session reset |
| `greeting` | app foreground, first per session | ❌ | 2.0s → idle |
| `happy` | correct answer, lesson complete | ❌ | 1.5s → idle |
| `celebrating` | level up, boss victory, evolution | ❌ | 3.5s → idle |
| `thinking` | API call > 800ms, quiz submit | ✅ | resolution |
| `worried` | wrong answer, 1st time | ❌ | 1.5s → idle |
| `hurt` | boss counter-attack, HP loss | ❌ | 1.2s → idle |
| `defeated` | player HP = 0 | ❌ | 2.5s → `worried` |
| `excited` | streak increment, gem drop | ❌ | 2.0s → idle |
| `sleeping` | app backgrounded > 10 min | ✅ | foreground |
| `evolving` | pet evolution threshold | ❌ | 5.0s, blocking |

### 4.4 Reaction Priority (Conflict Resolution)

When multiple triggers fire in the same frame, **highest priority wins**, lower-priority triggers are **dropped** (not queued), except where marked queueable.

```
1. evolving        (blocking, never dropped)
2. defeated
3. celebrating     (queueable)
4. hurt
5. worried
6. excited
7. happy
8. greeting
9. thinking
10. idleTired
11. idle
```

```dart
// apps/jahat_app/lib/services/mascot/mascot_controller.dart

class MascotController extends Notifier<MascotState> {
  MascotState _current = MascotState.idle;
  final _queue = <MascotState>[];

  void react(MascotState next, {bool queueable = false}) {
    if (next.priority < _current.priority) {
      if (queueable && _queue.length < 2) _queue.add(next);
      return;
    }
    _current = next;
    state = next;
  }

  void onAnimationComplete() {
    if (_queue.isNotEmpty) {
      _current = _queue.removeAt(0);
    } else {
      _current = MascotState.idle;
    }
    state = _current;
  }
}
```

### 4.5 Mascot Speech Bubbles

The mascot **may** speak. It must follow these rules:

| Rule | ✅ Good | ❌ Bad |
| :--- | :--- | :--- |
| First person, in-character | «سه تا اشتباه تو مشتق داشتی. بریم تمرین کنیم؟» | «Error: 3 incorrect answers detected» |
| Max 80 Persian characters | — | Long paragraphs |
| Never blocks UI | Bubble dismissible by tap-anywhere | Modal, requires dismiss button |
| Never repeats within 5 min | Deduped by key | Same bubble every screen open |
| Persian numerals | «۱۲ روز پشت سر هم» | «12 روز» |
| No exclamation overload | One «!» max | «عالی!!! فوقالعاده!!!» |
| Never guilt-trips | «برگرد، منتظرتم» | «تو ناامیدم کردی» |

Bubble strings live in `lib/l10n/mascot_fa.arb`, keyed by `MascotState` + context enum. **No inline strings.**

---

## 5. Screen Specifications

### 5.1 World Map Roadmap — `/roadmap`

**Replaces:** the Duolingo-style linear path.

**Concept:** A **horizontally-scrolling world** where each roadmap *unit* is a distinct biome. The student walks left-to-right in RTL → actually **right-to-left** (see §8.1).

#### Structure

```
┌──────────────────────────────────────────────┐
│  ⬤ Lv.7   ▓▓▓▓▓▓▓░░░  ۶۵۰/۹۰۰ XP   🔥 ۱۲   │  Gamification HUD (sticky)
├──────────────────────────────────────────────┤
│                                              │
│   🏔️ ──── 🌊 ──── 🏜️ ──── 🏰              │  Biome strip (scrollable)
│   done    done    ←YOU→   locked             │
│                                              │
│         ✦                                    │
│        ╱ ╲       ◉ active node               │
│       ✦   ◉─────✦                            │
│      ╱           ╲                           │
│     ✦  ✓          ✦  ✓                       │
│                                              │
│  ┌──────────────────────────────────────┐   │
│  │  مشتق — ۴ از ۹ گره تکمیل شده        │   │  Biome drawer (peek)
│  └──────────────────────────────────────┘   │
│                                        ╭───╮ │
│                                        │🐾 │ │  Docked companion
│                                        ╰───╯ │
└──────────────────────────────────────────────┘
```

#### Components

| File | Responsibility |
| :--- | :--- |
| `roadmap_page.dart` | Scaffold, HUD, biome drawer, scroll orchestration |
| `widgets/world_map_canvas.dart` | `CustomPaint` host, viewport transform |
| `widgets/world_map_painter.dart` | Terrain, path, ambience |
| `widgets/biome_strip.dart` | Horizontal biome selector |
| `widgets/roadmap_node_button.dart` | Individual node (kept from prior spec, restyled) |
| `widgets/node_speech_bubble.dart` | Companion bubble on active node |

#### Node Visual States

| State | Visual |
| :--- | :--- |
| `LOCKED` | Desaturated, `outline` only, 40% opacity, small lock glyph, no glow |
| `AVAILABLE` | Full color, 3px pulsing `glow` ring (1.2s `ambient` loop), gentle 2px float |
| `IN_PROGRESS` | Ring at 60% arc, ring color `glow`, no pulse — steady |
| `COMPLETED` | Filled with `primary`, gold ✓ stamp overlay, no ring, no animation |

**Node type glyphs** (unchanged from `design-mobile.md §3.1`, restyled as world objects):

| Type | World object |
| :--- | :--- |
| `VIDEO_LESSON` | A watchtower / lantern |
| `READING` / `LESSON` | A signpost / scroll stone |
| `QUIZ` / `MINI_EXAM` | A training dummy (1–3 stars above it) |
| `BOSS_BATTLE` | A **gate** (larger, 1.6× node size) |
| `FINAL_EXAM` | A **sealed vault**, gold, requires unit completion |
| `CONSULTATION` | A campfire with an advisor silhouette |

#### Biome Presets

Biome is a **tint**, not a new palette. Applied as `ambient` + terrain hue on the painter.

| Unit index | Biome | `ambient` | Terrain hue shift |
| :--- | :--- | :--- | :--- |
| 0 | `valley` | `#2D38C8` @ 0.06 | +0° |
| 1 | `coast` | `#1F9D6B` @ 0.07 | +40° |
| 2 | `desert` | `#FF8A3D` @ 0.06 | −30° |
| 3 | `highland` | `#4B9DD9` @ 0.06 | +15° |
| 4 | `ruins` | `#7A5BD9` @ 0.07 | +65° |
| 5 | `citadel` | `#C53637` @ 0.05 | −55° |

> **Accessibility constraint:** ambient opacity must **never** exceed `0.14`. If a biome's contrast ratio drops below 4.5:1 for body text, reduce opacity, don't change the hue.

#### Interaction

- **Scroll:** horizontal, free, with snap-to-node on release (magnetic within 60dp).
- **Tap node:** scale-down 0.94 → `fast` → `spring` back, then push route.
- **Tap locked node:** shake ±4dp for 300ms, `destructive`-tinted toast with the *actual* unlock condition from backend.
- **Long-press node:** peek card (node type, duration, XP reward, stars). No navigation.
- **Biome strip tap:** animated scroll to that biome's first node.

#### Performance

- Only render nodes within `viewport ± 1 screen width`. Cull the rest.
- Terrain is a **tiled** `ui.Image` cached in a `RepaintBoundary`. Do **not** repaint terrain per frame.
- Path is one `Path` object, rebuilt only on `RoadmapState` change.
- Floating/pulsing animation uses a single `AnimationController` shared by all `AVAILABLE` nodes. **Never one controller per node.**

---

### 5.2 Gamification HUD — global sticky header

**File:** `widgets/gamification/gamification_header.dart`

Present on: roadmap, pet, skill tree, leaderboard, remedial.
Hidden on: video player, boss battle, exam, chat.

```
┌──────────────────────────────────────────────┐
│  ⬤ Lv.7  ▓▓▓▓▓▓▓░░░  ۶۵۰/۹۰۰   🧠 ۲۴  🔥۱۲ │
│  avatar  xp bar      xp text    gems  streak │
└──────────────────────────────────────────────┘
```

| Element | Spec |
| :--- | :--- |
| Avatar | 36dp circle, `radiusPill`, 2px `glow` ring if level-up pending |
| Level badge | `xpNumeral`, overlaid bottom-right of avatar, `glow` background pill |
| XP bar | 96dp wide, 8dp tall, `radiusPill`, `xpTrack` bg, `xp` fill, animated `moderate` |
| XP text | `caption` IRANSans, Persian numerals, `onSurfaceMuted` |
| Gem count | `gem` icon 16dp + Persian numeral, `radiusPill` `surfaceSunken` chip |
| Streak | `streak` flame + Persian numeral; greyscale to `streakCold` if broken today |
| Tap XP bar | Bottom sheet: level formula breakdown, XP to next level, recent XP events |
| Tap streak | Bottom sheet: 7-day calendar, multiplier, freeze tokens |
| Tap gems | Push `/skill-tree` |

**XP fill animation:** must animate **from previous value to new value**, never from 0. On level-up, bar fills to 100%, flashes `glow`, resets to 0, plays `celebrating` mascot state, shows level-up overlay.

**Level-up overlay** (blocks, 3.5s, mood override → `world`):
- Radial gold burst, level numeral in `hudNumeral`, IRANYekan
- New unlocks listed with icons
- Single tap-anywhere to dismiss
- **Never** show more than one per session-hour; queue the rest

---

### 5.3 Boss Battle Arena — `/exam/boss/:id`

**Mood:** `arena` (dark, forced)

This is the flagship. Everything else can be good; this must be **great**.

#### Layout

```
┌──────────────────────────────────────────────┐
│ ← خروج                    دور ۴/۱۰    ⏱ ۰۲:۱۴│  Exit / Turn / Timer
├──────────────────────────────────────────────┤
│                                              │
│              ╭──────────────╮                │
│              │  ▓▓▓▓▓▓░░░░  │  ۲۴۰/۳۰۰      │  Boss HP (top, wide)
│              │   🐉 BOSS    │                │
│              ╰──────────────╯                │
│                   ▲ vulnerable               │
│                                              │
│  ┌────────────────────────────────────────┐ │
│  │                                        │ │
│  │   متن سوال اینجا...                    │ │  Question card
│  │                                        │ │  (surfaceElevated)
│  │   ① گزینه یک                            │ │
│  │   ② گزینه دو                            │ │
│  │   ③ گزینه سه                            │ │
│  │   ④ گزینه چهار                          │ │
│  └────────────────────────────────────────┘ │
│                                              │
│  ╭──────╮                          ╭──────╮ │
│  │🛡 ۴۲ │  ▓▓▓▓▓▓▓▓▓▓ ۹۴/۱۰۰      │ ×۳   │ │  Shield / Player HP / Combo
│  ╰──────╯                          ╰──────╯ │
│         🐾 (companion, combat stance)        │
└──────────────────────────────────────────────┘
```

#### HUD Elements

| Element | Spec |
| :--- | :--- |
| **Boss HP** | Top, full-width minus `space32`. 12dp tall, `radiusPill`, `bossHp` gradient L→R (RTL-mirrored), white 1px inner highlight. Numerals in IRANYekan, centered above. |
| **Vulnerable marker** | Pulsing triangle above boss when a weak-topic question is active. `vulnerable` color, 0.8s `ambient` loop. |
| **Turn counter** | `دور ۴/۱۰` — IRANSans, `onSurfaceMuted` |
| **Timer** | `codeMono`, Latin numerals. Turns `destructive` under 30s, pulses at 10s. |
| **Question card** | `surfaceElevated`, `radiusArenaPanel`, `strokeBold` outline in `outline`. Never more than 1 on screen. |
| **Answer options** | Full-width, 56dp min height, `radiusMd`. `surfaceSunken` default → `primary` on correct → `destructive` on wrong. |
| **Shield hex ring** | 44dp, `playerShield`, 3dp stroke, arc = shield%. Hex shape (6-gon), rotates 15° on block. |
| **Player HP** | 88dp wide bar, 10dp tall, `playerHp` |
| **Combo** | `×۳` in `xpNumeral`, `combo` color. At ×3+ add a subtle scale pulse (1.0→1.05, 0.6s loop). |

#### Turn Flow (Timing Contract)

| Phase | Duration | What happens |
| :--- | :--- | :--- |
| `questionEnter` | 240ms | Card slides up 24dp + fades in |
| `answerSelect` | 90ms | Option scales to 0.97, haptic `selectionClick` |
| `resolving` | 400ms | Card locks, options dim, `thinking` mascot if > 800ms |
| `hit` (correct) | 600ms | Player lunges, boss recoils 16dp, `damageDealt` number floats up & fades, screen shake 6dp/120ms, haptic `heavyImpact`, combo +1 |
| `blocked` (wrong, shield > 0) | 500ms | Hex ring flashes, shield arc shortens, `damageTaken` floats, shake 8dp, haptic `mediumImpact`, combo → ×1 |
| `damaged` (wrong, shield = 0) | 700ms | Player HP drops, red vignette pulse 300ms, shake 12dp/200ms, haptic `heavyImpact` ×2, mascot `hurt` |
| `nextTurn` | 360ms | Card exits down, HUD numerals lerp to new values |

**Total per turn: 1.7–2.3s.** Do not exceed. Students answer ~10 questions; 25s of pure animation is the ceiling.

#### Damage Number Spec

```
Font:     IRANYekan, hudNumeral (36px Black)
Color:    damageDealt (#FFD95A) / damageTaken (#FF6B6B)
Motion:   spawn at boss center → arc up 64dp → fade out
Duration: 900ms, Curves.easeOutCubic
Scale:    0.6 → 1.15 → 1.0 (spring at 200ms)
Stacking: offset ±16dp horizontally per concurrent number, max 3
```

#### Victory / Defeat

**Victory:**
1. Boss dissolve (shader: pixelate + fade, 900ms)
2. Vignette opens, `glow` radial burst
3. Gem + XP counters count up (numerals, Persian)
4. Star rating stamps in, 1–3, staggered 200ms
5. Mascot `celebrating`
6. "ادامه" button, `primary`, `radiusPill`

**Defeat:**
1. Desaturate boss, player HP bar empties
2. Vignette closes to 80% for 1.5s
3. Mascot `defeated` → `worried`
4. Copy: **never** punitive. «این غول قویتر از امروز ما بود. بریم ضعفها رو تمرین کنیم؟»
5. Two CTAs: «تمرین هدفمند» → `/remedial`, «تلاش دوباره» → retry
6. **No XP is lost.** Ever. Losing must never feel like a setback.

#### Anti-Cheat / Integrity

- Timer is server-authoritative. Client displays, server decides.
- Question set is fetched per-turn, not all at once. No client-side answer key.
- HP/shield math is recomputed server-side on every turn; client state is optimistic only.
- If the app backgrounds mid-battle, the battle **pauses** (timer included) and shows a resume dialog.

---

### 5.4 Interactive Video Player — `/player/:id`

**Mood:** `arena` (dark, forced)

```
┌──────────────────────────────────────────────┐
│ ←  مشتق — جلسه ۳                     ⛶   ⋮  │
├──────────────────────────────────────────────┤
│                                              │
│              [ VIDEO VIEWPORT ]              │
│                                              │
│  ────●───────────────────────────────  04:12 │  Chapter timeline + timecode
│  ۱     ۲       ۳        ۴        ۵          │  Chapter markers
├──────────────────────────────────────────────┤
│  فصلها │ نظرات │ یادداشت                    │  Tabs
├──────────────────────────────────────────────┤
│  ● ۰۰:۴۵   فصل ۱ — تعریف مشتق              │
│  ○ ۰۳:۲۰   فصل ۲ — قواعد                  │
│  ○ ۰۷:۵۵   فصل ۳ — مثالها                 │
│  ▶ ۱۲:۱۰   فصل ۴ — تمرین                  │  ← current, gold
└──────────────────────────────────────────────┘
```

| Element | Spec |
| :--- | :--- |
| Viewport | `aspect-ratio: 16/9`, black letterbox, `radiusLg` on windowed mode |
| Controls | Auto-hide after 3s. Tap-anywhere to reveal. Fade 160ms. |
| Play/pause | 56dp, centered on first reveal only, then bottom-left |
| Timeline | 4dp tall, expands to 8dp on scrub. Chapter breaks = 2dp `glow` ticks. |
| Chapter list | Row height 64dp, current chapter = `glow` left border 3dp, IRANYekan timecode in `codeMono` |
| Comments | Timestamped, `radiusMd` bubbles, tapping a timestamp seeks the video |
| Notes | Free text, auto-saved to `NotesDao`, timestamped to current position |

#### In-Video Quiz

Triggers at server-defined timestamps.

```
┌──────────────────────────────────────────────┐
│                                              │
│  ┌────────────────────────────────────────┐ │
│  │  ⏸ ویدیو متوقف شد                       │ │
│  │                                        │ │
│  │  سوال: مشتق sin(x) چیست؟               │ │
│  │                                        │ │
│  │  ① cos(x)     ② -cos(x)               │ │
│  │  ③ sin(x)     ④ -sin(x)               │ │
│  │                                        │ │
│  │  [ ادامه ]                             │ │  disabled until answered
│  └────────────────────────────────────────┘ │
│                                              │
└──────────────────────────────────────────────┘
```

- **Blocks progression.** Video cannot resume until answered.
- Dims background to 60% black, no blur (perf).
- Wrong answer → mascot `worried`, hint shown, retry allowed once, then reveal + explain.
- Result written to `VideoQuizDao` and fed into the remedial engine.
- **Cannot be dismissed.** This is intentional. Back button exits the video entirely.

#### Fullscreen

- Mascot dock is **hidden**.
- Device orientation unlock: `landscapeLeft`, `landscapeRight`.
- Controls on the right side in RTL (thumb reach).
- On exit fullscreen, restore `portraitUp`.

---

### 5.5 Telegram-Style Chat — `/chat`, `/chat/:roomId`

**Mood:** `study` (but with `world` accents for the companion)

Chat is **deliberately calm**. No arcade elements inside message bubbles.

```
┌──────────────────────────────────────────────┐
│ ←  پشتیبانی                          🔍  ⋮  │
├──────────────────────────────────────────────┤
│  همه │ دورهها │ پشتیبانی │ مستقیم          │  Tab filters
├──────────────────────────────────────────────┤
│  ┌────────────────────────────────────────┐ │
│  │ ⬤  مربی احمدی              ۱۴:۰۲  ③  │ │  Room list
│  │    فایل تمرین رو فرستادم              │ │
│  └────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────┐ │
│  │ ⬤  گروه مشتق               ۱۲:۴۵      │ │
│  │    علی: سوال ۳ رو نفهمیدم             │ │
│  └────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘
```

| Element | Spec |
| :--- | :--- |
| Own bubble | `primary` bg, `primaryForeground` text, `radiusLg` with 4dp corner |
| Other bubble | `surfaceElevated`, `onSurface` text |
| Bubble max width | 78% of screen |
| Timestamps | `caption`, `onSurfaceMuted`, inside bubble, bottom-left (RTL) |
| Message status | Clock (pending), single ✓ (sent), double ✓ grey (delivered), double ✓ blue (read) |
| Voice message | Waveform widget, 32 bars, `primary` played / `mutedForeground` unplayed, play button 40dp |
| Reply preview | Left border 3dp `primary`, quoted text 2 lines, tap → scroll to original |
| Attachment | Thumbnail `radiusMd`, upload overlay with % in Persian numerals |
| Unread badge | `radiusPill`, `primary` bg, white numeral, min 20dp |
| Scroll-to-bottom FAB | 44dp, appears when > 1 screen scrolled up |

#### Real-time Indicators

- Typing: three dots animating in a `surfaceSunken` pill, 1.4s loop
- Online: 8dp `masteryMastered` dot on avatar, bottom-right
- Connection lost: inline `surfaceSunken` banner at top, `mutedForeground` text, retry button. **Never a modal.**

#### Offline Behavior (Zero-Mock Compliance)

- Messages write to `ChatDao` with `pending` status immediately
- Pending messages show reduced opacity + clock icon
- On reconnect, `OfflineSyncService` flushes in order
- **Never** show an optimistic message as `sent` before the server confirms

---

### 5.6 Remedial Dashboard — `/remedial` "میدان تمرین"

**Mood:** `study`

**Reframe:** weaknesses are **training grounds**, not a report card.

```
┌──────────────────────────────────────────────┐
│  میدان تمرین                                 │
├──────────────────────────────────────────────┤
│  ┌────────────────────────────────────────┐ │
│  │  نمره پیشبینی شده                      │ │
│  │      ۶۸٪  ←  ▲ ۴٪                     │ │  IRANYekan, large
│  └────────────────────────────────────────┘ │
├──────────────────────────────────────────────┤
│  نقشه ضعفها                                 │
│                                              │
│  مشتق        ▓▓▓▓▓▓▓▓░░  قوی               │
│  حد          ▓▓▓▓░░░░░░  نیاز به تمرین      │
│  انتگرال     ▓▓░░░░░░░░  ضعف بحرانی  ⚠️    │
│  سری         ▓▓▓▓▓▓░░░░  متوسط             │
│                                              │
├──────────────────────────────────────────────┤
│  تمرینهای پیشنهادی                          │
│  ┌────────────────────────────────────────┐ │
│  │ 🎯 انتگرال — ۳ درس خرد + ۱۲ سوال      │ │
│  │    ۱۵ دقیقه              [ شروع ]      │ │
│  └────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘
```

| Element | Spec |
| :--- | :--- |
| Predicted score | `hudNumeral` but at 32px, IRANYekan, `glow` when improving |
| Heatmap bar | 12dp tall, `radiusPill`, gradient from `masteryCritical` → `masteryMastered` |
| Mastery label | Right-aligned, `bodyMedium`, colored by level |
| Critical marker | ⚠️ glyph, `masteryCritical`, 16dp, only on `criticalWeakness` |
| Action card | `surfaceElevated`, `radiusXl`, icon + title + meta + CTA |
| CTA button | `primary`, `radiusPill`, 40dp, right-aligned |
| Mascot | `dockCorner`, reacts to `criticalWeakness` count on entry |

#### Interactive Reassessment

When a reassessment quiz is completed:
1. Bar animates from old → new mastery over 600ms
2. Predicted score counts up/down with Persian numerals
3. If improving: `happy` mascot, `glow` pulse on the bar
4. If not: `thinking` mascot, **no negative animation**. Copy: «دادهها ثبت شد. ادامه بده.»
5. Offline completions queue via `RemedialDao` and animate on next sync

---

### 5.7 Pet Sanctuary — `/pet`

**Mood:** `world` (light scaffold, `tactile` elevation)

This is the emotional home base.

```
┌──────────────────────────────────────────────┐
│  ⬤ Lv.7  ▓▓▓▓▓▓▓░░░ ۶۵۰/۹۰۰  🧠۲۴  🔥۱۲    │
├──────────────────────────────────────────────┤
│                                              │
│                  ╭─────╮                     │
│                  │ 🐾  │                     │  Large, animated
│                  │     │                     │  Rive, full state machine
│                  ╰─────╯                     │
│                  «نام: جاهت»                 │
│                  مرحله ۳ — نوجوان            │
│                                              │
├──────────────────────────────────────────────┤
│  🍖 سیری      ▓▓▓▓▓▓▓░░░  ۷۲٪               │
│  ⚡ انرژی     ▓▓▓▓▓▓▓▓▓░  ۸۸٪               │
│  😊 شادی      ▓▓▓▓▓░░░░░  ۵۴٪               │
│  🎭 حالت      خوشحال                         │
├──────────────────────────────────────────────┤
│  [ غذا دادن ]  [ بازی ]  [ استراحت ]        │
└──────────────────────────────────────────────┘
```

| Stat | Decay | Restore | Cap |
| :--- | :--- | :--- | :--- |
| Happiness (شادی) | −2/hour | Correct answers (+1), boss win (+10), play action (+8) | 100 |
| Hunger (سیری) | −3/hour | Feed action (costs XP or gems) | 100 |
| Energy (انرژی) | −1.5/hour | Rest action (real-time, 30 min cooldown) | 100 |
| Mood (حالت) | derived | `f(min(happiness, hunger, energy))` | enum |

**Mood derivation:**

```dart
PetMood moodOf(int happiness, int hunger, int energy) {
  final worst = [happiness, hunger, energy].reduce(min);
  if (worst >= 80) return PetMood.thriving;
  if (worst >= 60) return PetMood.happy;
  if (worst >= 40) return PetMood.okay;
  if (worst >= 20) return PetMood.sad;
  return PetMood.struggling;
}
```

**Critical rule:** decay **pauses** when the student has been inactive > 48h. A returning student must never find their pet in a punished state. On return after > 48h, pet is set to `okay` minimum with a welcoming reaction.

**Evolution stages:**

| Stage | Requirement | Visual delta |
| :--- | :--- | :--- |
| ۱ — بچه | default | Small, round, big eyes |
| ۲ — کودک | Level 5 | Taller, ears grow |
| ۳ — نوجوان | Level 10 | Slimmer, markings appear |
| ۴ — بالغ | Level 20 | Full size, aura glow |
| ۵ — استاد | Level 40 + 3 boss wins | Crown, particle trail |

Evolution is **never** automatic mid-screen. It queues and plays as a **blocking full-screen moment** with `world` mood override, 5s, skippable after 2s.

---

### 5.8 Skill Tree — `/skill-tree`

**Mood:** `world`

A constellation, not a list.

```
┌──────────────────────────────────────────────┐
│  درخت مهارت              🧠 ۲۴ جم          │
├──────────────────────────────────────────────┤
│                                              │
│        ○────────○                            │
│        │        │                            │
│        ●────────◉────────✦                  │
│        │        │        │                   │
│        ○        ●        ○                   │
│                                              │
│         ● unlocked (gold ring)               │
│         ◉ available (pulsing)                │
│         ✦ affordable but locked by prereq    │
│         ○ locked (grey)                      │
└──────────────────────────────────────────────┘
```

| Element | Spec |
| :--- | :--- |
| Node | 44dp circle, `radiusNode`, 3dp border |
| Unlocked | `primary` fill, gold ✓ |
| Available | `surfaceElevated`, pulsing `glow` border, 1.2s loop |
| Locked | `surfaceSunken`, `outline` border, 40% opacity |
| Connector | 2dp line, `primary` if both ends unlocked, `outline` otherwise |
| Gem cost | Pill below node, Persian numeral, `gem` bg |
| Tap | Bottom sheet: name, effect, cost, prerequisites, unlock button |
| Unlock | Gem flies from HUD to node (400ms arc), burst, `excited` mascot |

**Layout data** comes from backend as `{nodeId, x, y, prerequisites[], cost, effect}` on a 1000×1000 virtual grid. Client scales to viewport. **Never hardcode positions.**

**Pan/zoom:** `InteractiveViewer`, min 0.6×, max 2.0×, `boundaryMargin: 64`. Double-tap to reset.

---

### 5.9 Leaderboard — `/leaderboard`

**Mood:** `world`

```
┌──────────────────────────────────────────────┐
│  جدول امتیازات        [ هفته ] [ ماه ] [ کل ]│
├──────────────────────────────────────────────┤
│                  ╭─────╮                     │
│                  │ ۲    │                     │  Podium, 1-2-3
│                  ╰─────╯                     │
│        ╭─────╮          ╭─────╮              │
│        │ ۱    │          │ ۳    │              │
│        ╰─────╯          ╰─────╯              │
├──────────────────────────────────────────────┤
│   ۴  ⬤ مریم              ۱٬۲۴۰              │
│   ۵  ⬤ رضا               ۱٬۱۰۵              │
│  ─────────────────────────────────────────  │
│   ۱۲ ⬤ شما (شما)          ۶۵۰  ← highlight │
│  ─────────────────────────────────────────  │
│   ۱۳ ⬤ سارا               ۶۴۰                │
└──────────────────────────────────────────────┘
```

| Element | Spec |
| :--- | :--- |
| Podium avatars | 64dp / 56dp / 56dp, `radiusPill`, gold/silver/bronze ring |
| Rank numerals | IRANYekan, Persian |
| Own row | `primary` @ 8% bg tint, 3dp left border `primary`, sticky |
| Avatar fallback | Initial letter in `primary` circle |
| Empty state | Illustration + «هنوز کسی امتیاز نگرفته. تو اول باش!» |
| Offline | Last cached leaderboard + "آخرین بهروزرسانی" timestamp in Persian |

---

## 6. Component Library

All components live in `lib/widgets/`. **Nothing feature-specific goes in `widgets/`.**

### 6.1 Atoms

| Component | File | Notes |
| :--- | :--- | :--- |
| `JahatButton` | `widgets/atoms/jahat_button.dart` | Variants: `primary`, `secondary`, `ghost`, `danger`. Sizes: `sm` (40), `md` (48), `lg` (56). |
| `JahatIconButton` | `widgets/atoms/jahat_icon_button.dart` | Min 48dp touch target regardless of visual size |
| `JahatChip` | `widgets/atoms/jahat_chip.dart` | Filter, tag, cost |
| `JahatBadge` | `widgets/atoms/jahat_badge.dart` | Count, status |
| `JahatBar` | `widgets/atoms/jahat_bar.dart` | Linear, animated, with track + fill + optional glow |
| `JahatRing` | `widgets/atoms/jahat_ring.dart` | Circular progress, used by nodes and shield |
| `JahatNumeral` | `widgets/atoms/jahat_numeral.dart` | **Enforces Persian/Latin numeral rule** |
| `JahatDivider` | `widgets/atoms/jahat_divider.dart` | Hairline, `outline` |
| `JahatSkeleton` | `widgets/atoms/jahat_skeleton.dart` | Shimmer, must match final layout dimensions |

> **`JahatNumeral` is mandatory.** Every number rendered in the app goes through it. It takes `PersianNumeral` or `LatinNumeral` as a required type, so a developer cannot accidentally render the wrong script.

```dart
class JahatNumeral extends StatelessWidget {
  final num value;
  final NumeralScript script;   // .persian | .latin
  final TextStyle? style;
  final String? prefix, suffix;
  // ...
}
```

### 6.2 Molecules

| Component | File |
| :--- | :--- |
| `GamificationHeader` | `widgets/gamification/gamification_header.dart` |
| `MascotDock` | `widgets/mascot/mascot_dock.dart` |
| `MascotBubble` | `widgets/mascot/mascot_bubble.dart` |
| `NodeButton` | `widgets/roadmap/roadmap_node_button.dart` |
| `BiomeStrip` | `widgets/roadmap/biome_strip.dart` |
| `ChatBubble` | `widgets/chat/chat_bubble.dart` |
| `VoiceWaveform` | `widgets/chat/telegram_waveform_widget.dart` |
| `HeatmapBar` | `widgets/remedial/heatmap_bar.dart` |
| `ActionCard` | `widgets/remedial/action_card.dart` |
| `PetStatRow` | `widgets/gamification/pet_stat_row.dart` |
| `SkillNode` | `widgets/gamification/skill_node.dart` |
| `LeaderboardRow` | `widgets/gamification/leaderboard_row.dart` |
| `EmptyState` | `widgets/states/empty_state.dart` |
| `ErrorState` | `widgets/states/error_state.dart` |
| `OfflineBanner` | `widgets/states/offline_banner.dart` |

### 6.3 Universal State Contract

**Every** screen that fetches data must render exactly four states. No exceptions.

```dart
sealed class ViewState<T> {
  const ViewState();
}
class Loading<T> extends ViewState<T> { const Loading(); }
class Loaded<T> extends ViewState<T> { final T data; const Loaded(this.data); }
class Empty<T> extends ViewState<T> { final String messageKey; const Empty(this.messageKey); }
class Failure<T> extends ViewState<T> { final JahatError error; const Failure(this.error); }
```

| State | Visual | Copy rule |
| :--- | :--- | :--- |
| `Loading` | `JahatSkeleton` matching final layout. **Never** a bare spinner. | — |
| `Empty` | Illustration + one-line Persian message + one CTA | Never «داده ای یافت نشد» |
| `Failure` | Inline banner, `destructive` icon, retry button | Actual error class, humanized |
| `Offline` | `OfflineBanner` at top, content below from cache | «آفلاین — آخرین بهروزرسانی: ۱۴:۳۲» |

**Error humanization map** (`lib/utils/error_messages.dart`):

| Error | Persian copy |
| :--- | :--- |
| `DioExceptionType.connectionTimeout` | «اتصال کند شد. دوباره امتحان کن.» |
| `DioExceptionType.receiveTimeout` | «سرور دیر جواب داد. دوباره بزن.» |
| `401` | (handled by interceptor — redirects, no UI) |
| `403` | «دسترسی به این بخش نداری.» |
| `404` | «این محتوا پیدا نشد.» |
| `429` | «کمی آرامتر! چند لحظه صبر کن.» |
| `5xx` | «مشکلی از طرف ما بود. داریم درستش میکنیم.» |
| `SocketException` | «اینترنت قطع است.» |

**Banned copy:** «خطا رخ داد», «مشکل ناشناخته», raw exception strings, English error text.

---

## 7. Iconography & Illustration

### 7.1 Icons

- **Set:** Material Symbols Rounded, weight 400, filled=false, grade 0
- **Optical size:** 20dp (inline), 24dp (standard), 28dp (nav), 32dp (hero)
- **Color:** inherits from `onSurface` unless semantically colored
- **Stroke:** Material Symbols Rounded already has correct weight; do not add outlines

**Custom icons** (author as SVG, 24×24, 2dp stroke, rounded caps):

| Icon | Use |
| :--- | :--- |
| `node_video` | Lantern/watchtower glyph |
| `node_reading` | Signpost |
| `node_quiz` | Training dummy |
| `node_boss` | Gate |
| `node_final` | Vault |
| `node_consult` | Campfire |
| `gem` | Skill currency |
| `streak_flame` | Streak |
| `shield_hex` | Boss battle shield |
| `pet_hunger` / `pet_energy` / `pet_happiness` | Pet stats |

### 7.2 Illustration

- **Style:** flat vector, 2-tone (base + `primary` @ 20%), rounded, no gradients, no outlines
- **Palette:** strictly from `JahatColors` + `JahatWorldColors`
- **Sizes:** 120dp (inline empty), 240dp (full-screen empty)
- **Format:** SVG, optimized via `svgo`, ≤ 12 KB each
- **Required illustrations** (minimum set):
  1. Empty roadmap (new user)
  2. Empty chat
  3. Empty leaderboard
  4. Offline / no connection
  5. Generic error
  6. Boss defeated (victory)
  7. Boss defeat (encouragement)
  8. Pet evolution
  9. Onboarding × 3

---

## 8. RTL, Localization & Bidirectional Rules

### 8.1 The World Scrolls Right-to-Left

**This is the single most important RTL decision in this document.**

In an RTL world map, **progress moves right → left**. The student starts at the right edge and travels leftward.

```dart
// Roadmap viewport transform
final dir = Directionality.of(context);
final signedX = dir == TextDirection.rtl ? -nodeX : nodeX;
```

- Biome strip order: index 0 at the **right**
- `AVAILABLE` node pulse ring: symmetric, no direction
- Floating/particle motion: mirrored horizontally in RTL
- Scroll physics: **do not** use `reverse: true` — apply the sign flip in the painter instead. `reverse` breaks snap logic and accessibility scroll order.

### 8.2 Element-Level Rules

| Element | RTL treatment |
| :--- | :--- |
| Text | Right-aligned by default |
| Back arrow | Points **right** (→), positioned top-**right** |
| Progress bars | Fill from **right** to left |
| Boss HP (L→R gradient in LTR) | Mirrored to R→L |
| Timelines | Playhead travels right → left |
| Chat own-bubbles | Right-aligned |
| Chat timestamps | Bottom-left inside bubble |
| Form labels | Right-aligned above field |
| Icon + label | Icon on the **right**, label to its left |
| Chevrons | Point **left** (‹) for "go deeper" |
| Swipe actions | Swipe **left-to-right** to reveal |
| Numbers | Persian numerals, but **number order stays LTR** (`۱۲۳` reads left-to-right within itself) |

### 8.3 Mixed-Direction Strings

Use Unicode isolates for any string mixing Persian and Latin/numerals:

```dart
// ✅ Correct
'مدت ویدیو: \u2066${timecode}\u2069 دقیقه'

// ❌ Wrong — timecode will render in the wrong position
'مدت ویدیو: $timecode دقیقه'
```

**Rule:** every `codeMono` / Latin numeral interpolation inside a Persian string **must** be wrapped in `\u2066 ... \u2069` (LRI/PDI).

### 8.4 Locale Support

| Locale | Status | Notes |
| :--- | :--- | :--- |
| `fa_IR` | **Primary, complete** | All copy authored here first |
| `en_US` | Secondary, complete | Latin numerals throughout, LTR mirror |
| `ar` | Not planned | Would require numeral + font review |

**Copy is never hardcoded.** All strings in `lib/l10n/*.arb`. A CI check must fail the build on any string literal > 3 chars inside a widget file (excluding `debugPrint`).

---

## 9. Accessibility

**Target: WCAG 2.2 AA minimum. AAA for body text where achievable.**

### 9.1 Contrast

| Pair | Required | Verified |
| :--- | :--- | :--- |
| `onSurface` on `surface` (light) | 4.5:1 | `#02141B` on `#F8FDFE` = 17.2:1 ✅ |
| `onSurfaceMuted` on `surface` (light) | 4.5:1 | `#516770` on `#F8FDFE` = 5.9:1 ✅ |
| `onSurface` on `surface` (dark) | 4.5:1 | `#F5F9FB` on `#01070B` = 18.4:1 ✅ |
| `onSurfaceMuted` on `surface` (dark) | 4.5:1 | `#839298` on `#01070B` = 6.8:1 ✅ |
| `primaryForeground` on `primary` | 4.5:1 | `#F8FDFE` on `#2D38C8` = 7.1:1 ✅ |
| `glow` on `arena.surface` | 3:1 (large) | `#FFD95A` on `#01070B` = 13.9:1 ✅ |
| `masteryCritical` on `surface` | 4.5:1 | `#C53637` on `#F8FDFE` = 5.2:1 ✅ |

**Ambient tint reduces contrast.** Any surface with `ambientOpacity > 0` must be re-verified. The 0.14 cap exists for this reason.

**Golden-file test:** every text/background pair in the design system is asserted in `test/theme/contrast_test.dart`. Build fails on regression.

### 9.2 Color Independence

**Color must never be the only signal.**

| Signal | Color | Plus |
| :--- | :--- | :--- |
| Mastery level | red/orange/blue/green | **Label text** (ضعف بحرانی / نیاز به تمرین / متوسط / قوی) |
| Message status | grey/blue ✓ | **Shape** (single ✓ vs double ✓) |
| Node state | gold ring | **Glyph** (lock / ring / ✓) |
| Boss vulnerable | pink pulse | **Triangle marker** above boss |
| Correct/wrong | green/red | **Icon** (✓ / ✗) + haptic |

### 9.3 Touch Targets

- **Minimum 48×48dp** for every interactive element
- **Minimum 8dp** spacing between adjacent targets
- Roadmap nodes are 64dp visual / 72dp touch
- Answer options are full-width, 56dp minimum height

### 9.4 Screen Reader (TalkBack / VoiceOver)

- Semantic labels on **every** icon-only button
- Roadmap nodes announce: `«گره ۳، آزمون کوچک، فعال، ۲ ستاره از ۳»`
- Boss HP announces on change: `«جان غول: ۲۴۰ از ۳۰۰»` (throttled to 1 per 3s)
- Damage numbers are **`ExcludeSemantics`** — they're decorative, the announcement covers it
- Mascot is `ExcludeSemantics` unless it carries actionable info, in which case the bubble text is the semantic node
- Chat bubbles: label = sender + time + body, one node
- All charts/heatmaps: a text summary node precedes them

### 9.5 Reduce Motion

`MediaQuery.disableAnimations == true` must:

| Effect | Behavior |
| :--- | :--- |
| Node pulse | Static ring, no pulse |
| Ambient particles | Removed entirely |
| Screen shake | Removed |
| Damage number float | Cross-fade in place, 200ms |
| Mascot idle loop | Frozen at frame 0 |
| Mood transition | Instant swap |
| Level-up burst | Simple fade, 300ms |
| Page transitions | `NoTransition` |
| Parallax | Disabled |

**Nothing is removed that carries information.** Only the motion is removed.

### 9.6 Text Scaling

- Support up to **200%** text scale
- Layouts must not overflow at 200% — use `Flexible` / `FittedBox`, never fixed heights on text containers
- Roadmap node labels: truncate with ellipsis at 2 lines, never shrink the node
- HUD: at >150% scale, collapse the XP text and keep only the bar

---

## 10. Performance Budgets

These are **hard limits**, enforced in CI where possible.

| Metric | Budget |
| :--- | :--- |
| Cold start → first frame | < 2.0s (mid-range Android) |
| Route transition | < 300ms |
| Roadmap 60fps scroll | Sustained, jank < 1% frames |
| Boss battle frame time | < 16ms p95 |
| Mascot Rive | < 2ms per frame |
| Memory (idle) | < 180 MB |
| Memory (boss battle) | < 260 MB |
| App size (arm64 APK) | < 28 MB |
| Rive asset | < 180 KB |
| World map terrain tiles | < 400 KB total |
| Network: roadmap payload | < 120 KB gzipped |

### 10.1 Rules

1. **One `AnimationController` per screen**, not per element. Use a `TickerProviderStateMixin` on the page and pass the ticker down, or use `AnimatedBuilder` on a shared `Listenable`.
2. **`RepaintBoundary`** around: world map terrain, video viewport, mascot, each chat bubble list item.
3. **`const` constructors** everywhere possible. Lint rule `prefer_const_constructors` is an error, not a warning.
4. **No `Opacity` widget** in animation loops — use `AnimatedOpacity` or `FadeTransition`, or bake alpha into the color.
5. **No `ClipRRect` inside scrollables** where avoidable — use `BoxDecoration` with `borderRadius` + `clipBehavior`.
6. **Image caching:** `cached_network_image` with a 200MB disk cache, `memCacheWidth` set to the render width.
7. **List virtualization:** `ListView.builder` always. Chat uses `ListView.builder(reverse: true)` with a bounded cache extent.
8. **Roadmap culling:** only paint nodes within `viewport ± 1×screenWidth`.
9. **Rive:** instantiate **once**, reuse via a provider. Never in a `build()`.
10. **Shader warmup:** the boss dissolve shader must be warmed on app start via `FragmentProgram` in the startup gate.

### 10.2 Startup Gate Additions

Add to `main.dart`'s startup sequence (after DB init, before route guard):

```dart
// Warm up expensive resources before first paint
await Future.wait([
  rootBundle.load('assets/rive/mascot.riv'),      // parse Rive
  precacheWorldMapTiles(),                          // first biome only
  warmBossDissolveShader(),                         // compile shader
  JahatFontLoader.ensureLoaded(),                   // IRANSans + IRANYekan
]);
```

Font loading is **critical** — Persian fonts are large and a FOUT on the roadmap is unacceptable.

---

## 11. File Structure

```
apps/jahat_app/lib/
├── config/
│   ├── theme/
│   │   ├── app_colors.dart              # + JahatWorldColors
│   │   ├── app_dimensions.dart          # + radiusNode, strokeBold, etc.
│   │   ├── app_motion.dart              # NEW
│   │   ├── app_typography.dart          # + world styles
│   │   ├── jahat_mood.dart              # NEW — ThemeExtension
│   │   ├── mood_presets.dart            # NEW
│   │   └── theme.dart                   # builds ThemeData per mood
│   ├── providers/
│   │   ├── mood_provider.dart           # NEW
│   │   ├── mascot_provider.dart         # NEW
│   │   └── auth_state_provider.dart     # existing
│   └── router/
│       └── app_router.dart              # + mood-aware transitions
├── widgets/
│   ├── atoms/                           # see §6.1
│   ├── molecules/                       # see §6.2
│   ├── mascot/
│   │   ├── mascot_dock.dart
│   │   ├── mascot_bubble.dart
│   │   └── mascot_view.dart             # Rive host
│   ├── roadmap/
│   │   ├── world_map_canvas.dart
│   │   ├── world_map_painter.dart
│   │   ├── biome_strip.dart
│   │   ├── roadmap_node_button.dart
│   │   └── node_speech_bubble.dart
│   ├── exam/
│   │   ├── boss_hp_bar.dart
│   │   ├── player_hud.dart
│   │   ├── combo_counter.dart
│   │   ├── damage_number.dart
│   │   └── shield_hex.dart
│   ├── chat/                            # existing + restyle
│   ├── remedial/
│   │   ├── heatmap_bar.dart
│   │   ├── mastery_label.dart
│   │   └── action_card.dart
│   ├── gamification/
│   │   ├── gamification_header.dart
│   │   ├── xp_bar.dart
│   │   ├── streak_chip.dart
│   │   ├── gem_chip.dart
│   │   ├── skill_node.dart
│   │   ├── skill_connector.dart
│   │   ├── pet_stat_row.dart
│   │   └── leaderboard_row.dart
│   └── states/
│       ├── loading_state.dart
│       ├── empty_state.dart
│       ├── error_state.dart
│       └── offline_banner.dart
├── services/
│   └── mascot/
│       ├── mascot_controller.dart
│       ├── mascot_events.dart
│       └── mascot_priority.dart
├── models/
│   ├── world/
│   │   ├── biome.dart
│   │   ├── world_map_layout.dart
│   │   └── node_position.dart
│   └── gamification/
│       ├── pet_state.dart
│       ├── pet_mood.dart
│       ├── skill_tree.dart
│       └── leaderboard_entry.dart
├── utils/
│   ├── error_messages.dart              # NEW — humanization map
│   ├── numeral_formatter.dart           # NEW — Persian/Latin
│   └── bidi.dart                        # NEW — LRI/PDI helpers
├── l10n/
│   ├── app_fa.arb
│   ├── app_en.arb
│   └── mascot_fa.arb                    # NEW
└── assets/
    ├── rive/mascot.riv
    ├── illustrations/*.svg
    └── world/terrain/*.png
```

---

## 12. Implementation Plan

### Phase 0 — Foundation (blocking, ~1 week)
1. `JahatMoodTheme` extension + presets + `lerp` implementation
2. `MoodScope` widget + `activeMoodProvider` + route mapping
3. `app_motion.dart` tokens
4. `JahatNumeral` + `numeral_formatter.dart` + `bidi.dart`
5. `error_messages.dart` humanization map
6. Contrast golden tests
7. **Gate:** all existing screens render correctly under `study` mood with **zero visual regressions**

### Phase 1 — Component Library (~1.5 weeks)
1. All atoms (§6.1)
2. All state components (`Empty`, `Error`, `Offline`, `Skeleton`)
3. `GamificationHeader`
4. **Gate:** component gallery screen (`/dev/components`) showing every atom in all 3 moods, both LTR/RTL, light/dark, 100%/200% text scale

### Phase 2 — Mascot (~1 week, parallel with Phase 3)
1. Rive authoring (external) → `mascot.riv`
2. `MascotController` + priority + queue
3. `MascotDock` with route-aware positioning
4. `MascotBubble` + `mascot_fa.arb`
5. Fallback PNG path
6. **Gate:** every state reachable from a debug menu; priority conflicts tested

### Phase 3 — Arena Screens (~2 weeks)
1. Boss battle HUD + turn flow + damage numbers
2. Interactive video player restyle + in-video quiz
3. Victory / defeat sequences
4. Haptics + audio hooks
5. **Gate:** 10 full battles at 60fps, p95 frame time < 16ms

### Phase 4 — World Screens (~2 weeks)
1. World map painter + terrain + biome system
2. Node rendering with culling + shared animation controller
3. RTL scroll + snap
4. Pet sanctuary + stat decay + evolution
5. Skill tree + `InteractiveViewer`
6. Leaderboard
7. **Gate:** roadmap scroll at 60fps with 200 nodes

### Phase 5 — Study Screens (~1 week)
1. Chat restyle (mood-aware)
2. Remedial dashboard heatmap + reassessment animation
3. Exam result report
4. **Gate:** all four states rendered for every screen

### Phase 6 — Hardening (~1 week)
1. Accessibility audit (screen reader, 200% scale, reduce motion)
2. Performance profiling on low-end device (target: Redmi 9A class)
3. RTL audit — every screen in both directions
4. Offline audit — airplane mode through every flow
5. Golden tests for all screens

---

## 13. QA & Acceptance Checklist

### Per Screen
- [ ] Renders in all 3 moods without layout break
- [ ] Renders in RTL **and** LTR
- [ ] Renders in light **and** dark
- [ ] Loading / Empty / Error / Offline states all implemented and designed
- [ ] No hardcoded strings (l10n check passes)
- [ ] All numerals go through `JahatNumeral`
- [ ] All mixed-direction strings use LRI/PDI
- [ ] All touch targets ≥ 48dp
- [ ] Screen reader announces correctly
- [ ] 200% text scale doesn't overflow
- [ ] Reduce-motion freezes (not removes) animation
- [ ] Contrast passes golden test with ambient tint applied

### Global
- [ ] Zero mock data anywhere (grep for `mock`, `fake`, `dummy`, `lorem` in `lib/` → 0 hits)
- [ ] Zero `Colors.*` or raw hex in `lib/widgets/` and `lib/pages/`
- [ ] Zero raw numeric `EdgeInsets` / `SizedBox` values
- [ ] Cold start < 2.0s on target device
- [ ] APK < 28 MB
- [ ] All 9 required illustrations present
- [ ] Mascot fallback path tested (delete `.riv`, verify PNG renders)
- [ ] Mood override never leaks past `dispose()`

### Content
- [ ] No punitive copy on defeat
- [ ] No system-voice mascot lines
- [ ] No «خطا رخ داد» anywhere
- [ ] Every empty state has an action
- [ ] Persian numerals in all reward contexts
- [ ] Latin numerals in all timecode/technical contexts

---

## 14. Do / Don't Reference Card

| ✅ Do | ❌ Don't |
| :--- | :--- |
| Read mood from `Theme.of(context).extension<JahatMoodTheme>()!` | Hardcode `JahatColors.background` in a widget |
| Use `JahatNumeral` for every number | Write `Text('$count')` |
| Cull off-screen roadmap nodes | Render all 200 nodes always |
| One `AnimationController` per screen | One per node / per bubble |
| Pause pet decay after 48h inactivity | Punish returning students |
| Keep defeat free of XP loss | Deduct points on loss |
| Make the mascot react to **real** state | Fire `celebrating` on screen open |
| Wrap Latin numerals in `\u2066...\u2069` | Let the bidi algorithm guess |
| Freeze animation for reduce-motion | Remove the element entirely |
| Cap ambient opacity at 0.14 | Push biome tint to 0.3 for "vibe" |
| Queue low-priority mascot reactions | Drop them silently or spam them |
| Design all four view states first | Ship the happy path and "add states later" |
| Warm shaders and fonts at startup | Compile shaders on first boss battle |
| Mirror the world scroll in RTL | Use `reverse: true` on the scroll view |
| Keep chat calm | Put arcade effects in message bubbles |
| Let the biome be a tint | Design 6 full palettes |

---

## 15. Open Questions / Decisions Deferred

| # | Question | Owner | Needed by |
| :-- | :--- | :--- | :--- |
| 1 | Rive vs Lottie for the mascot — final call | Design + Eng | Phase 2 start |
| 2 | Skill tree layout: server-authored positions vs client-computed | Backend | Phase 4 start |
| 3 | Leaderboard scope: global / cohort / friends | Product | Phase 4 start |
| 4 | Pet evolution: 5 stages confirmed, or 4? | Product | Phase 4 start |
| 5 | Boss battle: fixed 10 turns or HP-driven? | Game design | Phase 3 start |
| 6 | Gem earn rate — balance pass required | Product | Before Phase 4 |
| 7 | Should the mascot be nameable by the student? | Product | Phase 2 start |
| 8 | Audio: SFX library licensing | Design | Phase 3 start |

---

**End of specification.**

> This document is the contract. When in doubt, re-read §1.2. When still in doubt, ask: *does this make Jahat feel more like a place?* If no, cut it.
