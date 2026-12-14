# 🎮 Jahat Flutter App — Gamification UI Design Specification (`gamification-ui-design.md`)

> **Comprehensive visual & interaction redesign guide for `apps/jahat_app`**  
> *Transforming the classic Material 3 LMS interface into a cohesive **Tactile Living-World Arcade** ready for current and next-generation gamification modes, aligned with [`docs/design.md`](file:///d:/arush/jahat/docs/design.md) and [`docs/jahat.md`](file:///d:/arush/jahat/docs/jahat.md).*

---

## 1. Why the Current UI Feels "Classic" & The Target Vibe

### 1.1. Diagnosis of the Current Classic UI
While `apps/jahat_app` already has gamification data models and mood tokens (`JahatMoodTheme`, `JahatWorldColors`, `Duo3DActionButton`), large parts of the app still inherit a **flat, classic utility-app aesthetic**:
- **Flat Surfaces:** `SurfaceCard` uses a `12px` radius, `1px` hairline border, white `#FFFFFF` / `#101D22` fill, and subtle `elevation1` drop shadow—reading like a form or dashboard rather than a game world.
- **Flat Standard Buttons:** `JahatButton` uses an `8px` (`radiusMd`) flat rectangle with no physical depth, no press travel, and no tactile lip.
- **Static Backgrounds:** Scaffolds render solid `#F8FDFE` (light) or `#01070B` (dark) with zero atmospheric depth, texture, or biome presence.
- **Muted Feedback:** Progress bars, list rows, and status indicators lack glossy highlights, milestone ticks, and kinetic "juice" (micro-bounce, counter roll-up, haptic sync).

### 1.2. Target Vibe: **Tactile Living-World Arcade**
> *"Jahat is a place where you travel and level up, not a form you fill out."*

The redesigned UI blends **three visual principles**:
1. **Tactile Toy-Like Depth (Duolingo / Nintendo Polish):** Interactive elements feel physically pressable—featuring a crisp `2px` border, a darker `3px–4px` bottom lip (bezel), and a subtle top-edge specular highlight. When tapped, the surface physically depresses `3.5px` into its lip with `HapticFeedback.lightImpact()`.
2. **Atmospheric World-Building (RPG / Arcade):** Backgrounds are never dead empty voids; they carry subtle topographic contours, dot-matrices, biome-tinted ambient radials, or dark Arena energy grids depending on the active `JahatMood`.
3. **Academic Clarity First (Zero Visual Noise):** Gamification energy lives in **controls, rewards, HUD pills, and world nodes**—never behind body text, exam questions, or video players. Reading surfaces stay crisp, high-contrast, and calm.

---

## 2. Moods & Backgrounds (`bg`)

Instead of one flat background everywhere, every screen declares a `JahatMood` (`study`, `world`, `arena`) plus an optional **Biome / Event tint**, rendered by a layered background stack:

```
┌──────────────────────────────────────────────────────────┐
│ Layer 3: Foreground Content (Cards, Nodes, HUD)          │
├──────────────────────────────────────────────────────────┤
│ Layer 2: Ambient Glow & Vignette (Radial gradients)      │
├──────────────────────────────────────────────────────────┤
│ Layer 1: Subtle Pattern (Topographic lines / Dot grid)   │
├──────────────────────────────────────────────────────────┤
│ Layer 0: Base Canvas (Solid or vertical atmospheric sky) │
└──────────────────────────────────────────────────────────┘
```

| Mood | Light Base (`bg`) | Dark Base (`bg`) | Atmospheric Layering & Pattern | Where Used |
| :--- | :--- | :--- | :--- | :--- |
| **`study`** (Calm Focus) | `#F8FDFE` → `#EFF8FC` subtle vertical wash | `#01070B` | Ultra-faint `4%` dot-grid (`24px` spacing) with zero neon glow. Keeps long reading/exam focus effortless. | Lesson notes, Reports, Settings, Chat, Remedial review |
| **`world`** (Living Arcade) | `#EEF6FF` → `#F8FDFE` sky gradient | `#040E16` → `#01070B` | Soft radial biome glow (`8%–12%` opacity) behind the active node/pet + faint parallax mountain/cloud silhouettes or contour lines. | Home Dashboard, Stepping-Stones Roadmap, Pet Sanctuary, Quests, Leagues |
| **`arena`** (High-Stakes Battle) | `#F2F4FF` with `#2D38C8` `6%` corner glow | `#01070B` with `#0A1218` floor | Radial spotlight behind the Boss/Challenge, subtle perspective grid floor, and edge vignette (`#000000` at `35%`). | Boss Battles, Timed Blitz, PvP Duels, Combo Challenges |
| **`celebration`** (Overlay) | Translucent radial gold burst (`#FFCB00` at `14%`) | Translucent radial gold burst (`#FFD95A` at `16%`) | Rotating subtle sunbeam rays behind the earned badge/chest/pet evolution (never over raw text). | Level-up, Boss Victory, Streak Milestone, Chest Open |

### Background Rules
- **Pattern Opacity Cap:** Background textures/grids must stay between `3%` and `7%` opacity so they never compete with foreground text or `4.5:1` WCAG AA contrast.
- **No Raw White/Black Slabs in World/Arena:** Even in Light Mode, `world` cards sit on a slightly cool tinted canvas (`#EFF6FB` / `#F3F8FC`) so crisp `#FFFFFF` 3D cards pop off the background naturally.

---

## 3. Color System & Gamification Tokens

All colors extend [`app_colors.dart`](file:///d:/arush/jahat/apps/jahat_app/lib/config/theme/app_colors.dart) (`JahatColors` and `JahatWorldColors`) and stay 1:1 with the OKLCH web tokens.

### 3.1. Core & Semantic Gamification Palette

| Role | Light Hex | Dark Hex | Bottom Lip / Shadow Hex | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Action (Cobalt)** | `#2D38C8` / `#4788F2` | `#4B64D9` | `#1E2696` / `#2B66C9` | Main Quest CTAs, Start Lesson, Active Node |
| **Reward & XP (Brand Gold)** | `#FFCB00` | `#FFD95A` | `#D49B00` | **Strictly** XP, Coins, Stars, Level-Up, Claim Reward CTAs |
| **Mastery / Success (Emerald)** | `#10B981` / `#1F9D6B` | `#22C58B` | `#059669` | Completed nodes, Correct answers, Pet HP, Mastery |
| **Streak & Combo (Flame)** | `#F97316` / `#FF8A3D` | `#FB923C` | `#C2410C` | Daily streak `🔥`, Combo multipliers (`2x`, `3x`) |
| **Gems / Energy (Cyan)** | `#06B6D4` | `#22D3EE` | `#0891B2` | Gems, Streak Freeze, Special Boosters |
| **Boss / Epic (Arcane Violet)** | `#8B5CF6` | `#A78BFA` | `#6D28D9` | Boss Battle nodes, Epic chests, League tiers |
| **Danger / Damage (Crimson)** | `#C53637` | `#EF4444` | `#991B1B` | Boss HP, Wrong answer flash, Attack/Critical actions |
| **Locked / Neutral (Slate)** | `#E2E8F0` (fill) / `#94A3B8` (icon) | `#1E293B` (fill) / `#64748B` (icon) | `#CBD5E1` (light) / `#0F172A` (dark) | Locked nodes, Empty star slots, Disabled buttons |

### 3.2. The "Strict Gold" Rule
Per `docs/design.md` and `docs/jahat.md`:
> **Gold (`#FFCB00` / `#FFD95A`) is sacred.** Never use gold for generic icons, decorative dividers, or navigation highlights. Gold means **real earned value** (XP, Coins, Stars, Streak Milestones, Legendary Rarity).

### 3.3. Surface Elevation Tiers (Light & Dark)
1. **Tier 0 — Canvas:** `#EFF6FB` (World Light) / `#01070B` (Dark)
2. **Tier 1 — Sunken Well (Progress Tracks / Slots):** `#E2EEF4` (Light) / `#071318` (Dark) with `1px` inner top shadow.
3. **Tier 2 — Tactile Card:** `#FFFFFF` (Light) / `#101D22` (Dark) with `2px` border (`#D7E4E9` / `#1E323B`) and `3px` bottom lip (`#C5D6DF` / `#081115`).
4. **Tier 3 — Emissive Hero Card (Active Quest / Boss):** Tier 2 + colored `2px` border + soft `16px` outer glow (`glowSoft`).

---

## 4. Buttons & Interactive Controls

Classic flat `JahatButton` (`8px` radius) should be reserved for low-emphasis utility/settings actions. All primary, gameplay, and gamification flows use **Tactile 3D Arcade Buttons** (evolving [`Duo3DActionButton`](file:///d:/arush/jahat/apps/jahat_app/lib/widgets/duo_3d_action_button.dart)).

### 4.1. Anatomy of a Tactile 3D Button
- **Corner Radius:** `16px` (`radiusXl`+`2`) for standard rectangular CTAs; `999px` (`radiusPill`) for compact HUD chips and floating actions.
- **3D Lip:** `4.0px` bottom padding in `lipColor` (`0.5px` when pressed, with `3.5px` top margin shift in `80ms`).
- **Top Specular Sheen:** Optional `1.5px` inner top highlight (`Colors.white.withValues(alpha: 0.22)`) on glossy reward/claim buttons.
- **Touch Target:** Minimum `48dp` height (`52dp–56dp` for primary CTAs) with at least `8px` spacing between adjacent buttons.
- **Loading State:** Bounded `20x20` `CircularProgressIndicator(strokeWidth: 2)` matching `textColor` (never an unbounded spinner).
- **Haptics:** `HapticFeedback.lightImpact()` on tap up; `HapticFeedback.mediumImpact()` on major reward claim / boss strike.

### 4.2. Button Variants

| Variant | Fill | Lip | Text / Icon | When to Use |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Quest** | `#2D38C8` or `#4788F2` | `#1E2696` or `#2B66C9` | `#FFFFFF` | Start lesson, Continue roadmap, Check answer |
| **Reward / Claim** | `#FFCB00` (with top sheen) | `#D49B00` | `#02141B` (dark ink for `> 7:1` contrast) | Claim XP, Open chest, Collect daily bonus |
| **Success / Mastery** | `#10B981` | `#059669` | `#FFFFFF` | Correct answer continue, Complete quest |
| **Boss / Attack** | `#C53637` or `#8B5CF6` | `#991B1B` or `#6D28D9` | `#FFFFFF` | Enter Boss Battle, Use Power-up, Retry Boss |
| **Tactile Outline** | `#FFFFFF` / `#101D22` | `#CBD5E1` / `#081115` | `#2D38C8` / `#F5F9FB` | Secondary choices, Skip, View details |
| **Ghost / Quiet** | Transparent | None | `onSurfaceMuted` | Cancel, Dismiss, Minor links |

---

## 5. Cards, Containers & HUD Elements

### 5.1. Gamified Card Archetypes (Replacing Plain `SurfaceCard`)
- **Quest / Mission Card:**
  - `16px` radius, `2px` border, `3px` bottom lip.
  - Left/Start (RTL-aware): Squircle `48x48` (`14px` radius) icon badge with tinted background.
  - Center: Title (`IRANYekan`, Bold) + glossy segmented progress bar (`3/5` tasks).
  - End: Reward pill (`+50 XP` in Gold or `10 💎` in Cyan). When completed, the card border turns Emerald/Gold and reveals a tactile **Claim** button.
- **Rarity / Loot Card (Achievements, Badges, Shop Items):**
  - Rarity-coded `2px` border + subtle corner aura:
    - *Common:* Slate `#94A3B8`
    - *Rare:* Cobalt `#2D38C8`
    - *Epic:* Arcane Purple `#8B5CF6`
    - *Legendary:* Gold `#FFCB00` + animated diagonal shimmer sweep
- **HUD Top Bar Pills:**
  - Compact `36px–40px` height `radiusPill` containers floating over the World/Dashboard header.
  - Displays: **Streak (`🔥 12`)**, **Gems (`💎 240`)**, **XP / Level (`⚡ Lv.8`)**, and **Hearts/Shields (`🛡️ 3`)**.
  - Clicking any pill opens a quick-peek popover/sheet (e.g., Streak Calendar, Gem Shop, Level Progress) with a subtle `0.96` scale bounce.
- **Gamified Bottom Sheets & Modals:**
  - `28px` top corner radius, `2px` top/side border.
  - **Overlapping Crest Header:** A circular or hexagonal badge/Hodhod mascot avatar sits half-above the top edge of the sheet (`-32px` offset) to break the flat rectangular box silhouette.

---

## 6. Progress Bars, Roadmap Nodes & Typography

### 6.1. Glossy Progress Bars (XP, Course, Boss HP)
- **Track:** Sunken `12px–16px` height pill (`radiusPill`), background `#E2EEF4` (light) / `#071318` (dark).
- **Fill:** Rounded pill with a `3px` semi-transparent white highlight strip along the top third (`Colors.white.withValues(alpha: 0.28)`) to create a classic arcade "glass tube" feel.
- **Milestones:** Optional small vertical notches or chest icons at `50%` and `100%`.
- **Boss HP Bar:** Segmented crimson gradient (`#C53637` → `#A12F2F`) with a delayed white/amber "damage trail" bar that shrinks `300ms` after the main HP bar drops.

### 6.2. Stepping-Stones Roadmap Nodes
Aligned with `docs/design.md` §6.1:
- **Completed Node:** Emerald `#10B981` 3D circle with `#059669` `5px` lip + `1–3` Gold stars orbiting the bottom arc.
- **Active Node:** Cobalt `#2D38C8` 3D circle with pulsing concentric ring (`glowSoft`), floating **"شروع" (Start)** callout pill above, and **Hodhod / Pet Mascot** standing beside/on it.
- **Boss Battle Node:** Hexagonal or crowned `72x72` stone in Arcane Purple `#8B5CF6` with animated neon aura.
- **Locked Node:** Matte Slate `#E2E8F0` / `#1E293B` with sunken padlock icon and zero glow.

### 6.3. Typography, Numerals & RTL/LTR
- **Display / Arcade Numerals:** `IRANYekan` (ExtraBold `w800`) for XP counts, Combo multipliers (`x3`), Damage numbers, Level badges, and Button labels. Use tabular figures where counters animate.
- **Body / Questions:** `IRANSansWeb (FaNum)` for readable Persian prose and exam options.
- **RTL & Strict LTR:** All layouts use `EdgeInsetsDirectional` / `AlignmentDirectional`. Video seekbars, timers, and math formulas (KaTeX) remain strictly `Directionality(textDirection: TextDirection.ltr)` per `docs/design.md` §4.3.

---

## 7. Hodhod (هدهد) — The Living Interactive Core

To make the app feel **truly alive** rather than a static dashboard with a decorative sticker, **Hodhod (هدهد)** is elevated to the **primary interactive companion** across the entire experience, powered by the 9 canonical Rive poses in [`hodhod_pose.dart`](file:///d:/arush/jahat/apps/jahat_app/lib/widgets/hodhod/hodhod_pose.dart).

### 7.1. Three Presence Modes of Hodhod
1. **Hero Living Stage (Home / World & Pet Sanctuary):**
   - Hodhod occupies a dedicated atmospheric stage at the top of the World screen (standing on a floating stone/perch with soft ambient biome glow), **breathing and blinking continuously** (`neutral` idle loop).
   - **Tap-to-Guard (`crest`):** Tapping Hodhod directly triggers a silent **guard stance animation** (crown feathers flare open, wings raise defensively, `HapticFeedback.lightImpact()`, no speech bubble).
   - **Contextual Greeting (`wave` / `point`):** On app open or when a daily quest is ready, Hodhod waves or points directly toward the primary CTA.
2. **Active Battle / Quiz Companion (Arena & Exams):**
   - Floats in a compact `64x64` circular/squircle dock beside the Boss or question header.
   - Switches to `curious` while the student is thinking, `thumbsup` on a streak/combo, `jump` on Boss victory, and `talk` with a gentle hint (never mocking) on a wrong answer.
3. **Quiet Study Buddy (`study` Mood):**
   - Switches to `reading` (wearing study glasses) with reduced `motionScale` (`0.55`), staying calm and non-distracting while the student watches a lesson or reads notes.

### 7.2. Tactile Speech Bubble & Quick-Action Chips
- **Geometry:** `18px` radius, `2px` border, `3px` bottom lip (`#FFFFFF` light / `#101D22` dark), with a directional tail pointing toward Hodhod's beak.
- **Interactive Bubble:** Can include a single compact action pill (e.g., *"بزن بریم!"* or *"یه نکته بگو"*), auto-collapses gently, and never blocks core navigation.

### 7.3. Reactive Event → Pose Matrix

| User / App Event | Hodhod Pose (`HodhodPose`) | Visual & Motion Feedback |
| :--- | :--- | :--- |
| **Idle / Ambient** | `neutral` | Gentle `2000ms` breathing bob + natural eye blink |
| **Tap / Tickle Hodhod** | `crest` | Crown feathers flare open (`650ms`) + giggle bubble |
| **App Welcome / Return** | `wave` | Friendly wing wave + daily streak greeting |
| **Next Lesson / Quest Ready** | `point` | Points toward the active Stepping Stone or Quest CTA |
| **Reading Notes / Study Mood** | `reading` | Study glasses on, calm low-motion posture |
| **In-Quiz / Boss Thinking** | `curious` | Tilted head, thinking expression |
| **Correct Answer / Feed Pet** | `thumbsup` | Crisp nod + `+XP` / `+Happiness` float |
| **Boss Victory / Quest Claim** | `jump` | Full celebratory jump + earned Gold burst |
| **Hint / Companion Chat** | `talk` | Animated beak + friendly Persian guidance |

### 7.4. Motion, Juice & Mascot Guardrails
Using [`JahatMotion`](file:///d:/arush/jahat/apps/jahat_app/lib/config/theme/app_motion.dart) (`motionScale` from `JahatMoodTheme`):
- **Press & Release:** `90ms–160ms` (`instant` / `fast`), crisp spring rebound (`Curves.easeOutBack`, overshoot `<= 1.06`).
- **XP & Score Roll-up:** Numbers count up smoothly over `600ms` (`slow`) accompanied by floating `+25 XP` chips that drift up `24px` and fade out.
- **Boss Hit / Combo:** Subtle `2–4px` horizontal shake (`240ms`) + floating damage numeral (`#FFD95A`) + combo pill scale pulse.
- **Mascot Anti-Patterns:**
  - **No fake confetti:** Never trigger confetti for opening a tab, sending a chat, or navigating. Reserve confetti/bursts for genuine achievements (node clear, boss win, level-up, streak milestone).
  - **Warm, non-technical voice:** Hodhod never speaks server error codes or technical jargon.

---

## 8. Scaling to Next-Version Gamification Modes

This design system is modular so upcoming modes plug in without inventing new one-off styles:

| Upcoming Mode | Primary Mood | Key Visual Signature |
| :--- | :--- | :--- |
| **Daily & Weekly Quests** | `world` | Quest Cards with 3D Claim buttons + Chest milestone bar at top |
| **Leagues & Leaderboards** | `world` | Top-3 Podium with Gold/Silver/Bronze crests, promotion/demotion zone dividers (`Emerald` / `Crimson`), user row pinned with `Cobalt` 3D border |
| **Pet Sanctuary & Evolution** | `world` | Radial biome backdrop, XP/Happiness/Energy glossy bars, 3D Feed/Play action buttons, Evolution pedestal with Gold burst |
| **PvP Duels / Blitz Mode** | `arena` | Split-screen VS header, real-time dual HP/score bars, `3-2-1` arcade countdown, fast `160ms` answer feedback |
| **Streak Shop & Power-ups** | `world` | Rarity-bordered item cards, Cyan Gem price pills, 3D Equip/Buy buttons |
| **Skill Tree / Mastery Map** | `world` / `study` | Connected hex/circle nodes with glowing mastery paths (`#10B981` mastered, `#F59E0B` needs practice, `#EF4444` critical) |

---

## 9. Zero-Mock 4-State Policy & Accessibility (WCAG 2.2 AA)

Every gamified screen in `apps/jahat_app` must still implement all 4 states from `docs/design.md` §8:
1. **Loading:** `JahatSkeleton` / `LoadingState` shimmer matching the **exact 3D card & node geometry** (including lip space)—never a bare `CircularProgressIndicator`.
2. **Empty:** Friendly Hodhod illustration + encouraging Persian copy + one Tactile 3D Primary CTA.
3. **Error:** Clear Persian explanation + support reference code + Tactile 3D Retry button.
4. **Offline:** Amber offline banner + seamless fallback to local SQLite cached progress/roadmap (`SyncWorker` syncs earned XP when back online).

**Accessibility Checklist:**
- Contrast $\ge 4.5:1$ for all text (note: dark ink `#02141B` on Gold `#FFCB00` buttons, never white text on Gold).
- Contrast $\ge 3:1$ for HUD icons, node borders, and progress bars.
- Minimum `48 x 48 dp` touch targets with `8 dp` minimum gap.
