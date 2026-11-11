# jahat_app — Design Reference

> Persian-first Flutter companion for the Jahat Educational Institute portal: a scholarly workspace that reads like a Persian editorial page — pale blue-paper canvas, ink-blue primary, and a single gold heirloom accent, mirrored 1:1 to the web design system.

**Theme:** light & dark (mirrors web `:root` + `.dark` tokens in `jahat/src/app/globals.css`)
**Direction:** right-to-left (RTL), `locale: fa_IR`, `lang="fa"`
**Platform:** Android · Web · Windows (Flutter Material 3)

The app is a warm, education-first adaptation of the web portal's design architecture (`/d/arush/jahat/docs/design.md`). It borrows the *editorial-chamber* rhythm of **Wispr Flow** (cream/dark alternation, rounded section containers, weight-light display type), the *taxonomy-through-color* idea of **Gsap** (every discipline gets one hue), the *precision chrome* of **Linear** (hairline borders, one functional accent), and the *whitespace discipline* of **Apple** (generous padding, quiet chrome). Any change to colors, typefaces, or radii must stay in lockstep with `jahat/src/app/globals.css` so mobile and web remain visually identical.

---

## 1. Design System and Colors

The web project uses **OKLCH** color values for perceptually uniform brightness. The hex values below are the exact sRGB conversions of those OKLCH tokens (from `globals.css`) so Dart/Flutter can consume them directly. Light mode is a **cool blue-tinted paper**; dark mode is a **near-black blue** — never pure gray, never pure white.

### 1.1 Color Palette Mapping

| Token | Light Mode | Dark Mode | Description | Counterpart brand |
| :--- | :--- | :--- | :--- | :--- |
| `--background` | `#F8FDFE` | `#01070B` | Body / scaffold background (blue-tinted near-white) | Wispr cream → cool paper |
| `--foreground` | `#02141B` | `#F5F9FB` | Primary text color (near-black ink) | ElevenLabs ink |
| `--card` | `#FFFFFF` | `#101D22` | Card surfaces | Linear carbon |
| `--card-foreground` | `#02141B` | `#F5F9FB` | Text on cards | |
| `--primary` | `#2D38C8` | `#4B64D9` | Brand blue — highlight, primary buttons, links, ring focus | Linear acid-lime reserve |
| `--primary-foreground` | `#F8FDFE` | `#01070B` | Text on primary buttons | |
| `--secondary` | `#FFFFFF` | `#FFFFFF` | Secondary elements and pills (pure white in **both** themes) | |
| `--secondary-foreground` | `#02141B` | `#01070B` | Text on secondary elements | |
| `--muted` | `#E8F4F9` | `#071318` | Subtle backdrops / placeholders | Linear slate |
| `--muted-foreground` | `#516770` | `#839298` | Inactive states / labels / secondary text | Linear ash/fog |
| `--accent` | `#FFCB00` | `#FFD95A` | Brand gold — awards, highlights, hover accents. **Sparse by design** | Gsap category hue |
| `--accent-foreground` | `#F8FDFE` | `#01070B` | Text on accent surfaces | |
| `--destructive` | `#C53637` | `#A12F2F` | Errors / delete actions | |
| `--border` | `#D7E4E9` | `#101D22` | Borders / dividers (subtle, tinted) | Linear hairline |

**Notes:**
- `--secondary` is pure white in *both* themes (unchanged from web).
- `--primary` light `#2D38C8` is the brand blue — the **single dominant accent**, reserved for primary actions, links, focus rings. It plays the role of Linear's one functional accent: never decorative.
- `--accent` light `#FFCB00` is the brand gold — the "heirloom" hue, used sparingly for awards/highlights only.
- The palette stays **97% achromatic blue-cool neutrals + one blue + one gold** — deliberately narrower than the reference systems so single accents stay loud.

### 1.2 Layout & Border Radius

The base radius token is **`0.625rem` (10px)**. Flutter's stepwise radii mirror the web calc chain — the **6/8/10/14px ladder** is the entire radius vocabulary:

| Utility | Web calc | Value | Flutter token | Used for |
| :--- | :--- | :--- | :--- | :--- |
| `rounded-sm` | `var(--radius) - 4px` | `6px` | `radius-sm` | small tags, chips |
| `rounded-md` | `var(--radius) - 2px` | `8px` | `radius-md` | buttons, inputs |
| `rounded-lg` | `var(--radius)` | `10px` | `radius-lg` (base) | default containers |
| `rounded-xl` | `var(--radius) + 4px` | `14px` | `radius-xl` | cards, dialogs |

- **Elevation** uses layered shadows (premium card feel) rather than heavy borders — consistent with web's layered-shadow philosophy (and Linear's border-over-shadow is deliberately inverted here: Jahat cards read *raised*, not outlined).
- Card radius in the running app today is 12px (Material default) — the token truth is 14px (`radius-xl`); migrate components toward the ladder rather than inventing values.
- Pills: `999`–`9999px` (full-round) for badges, status chips, and bottom-nav selected states (Phantom/Apple geometry).

---

## 2. Typography

Type is the primary expression of hierarchy — two source families registered via `pubspec.yaml`, used as follows:

- **Sans font — `IRANSans`** (weights 200/300/400/500/700/900 registered in `globals.css`; bundled `IRANSansWeb_FaNum.ttf` + Black 900): the **workhorse** — titles, paragraphs, navigation, all interface controls, all Persian text. Analogous to Figtree/Inter in the reference set: geometric, calm, neutral.
- **Display/secondary font — `IRANYekan`** (bundled Medium 300/Light 900 variants): **headings and emphasis surfaces** — dashboard headers, exam/course titles, hero-like moments. It is the "display face" that gives the app its editorial personality; use it for large numbers/stats and section headers, not body copy.
- **Mono font — Platform monospace**: syntax-highlighted code blocks, logs, technical variables (e.g. course codes, exam identifiers), spreadsheets. No custom font bundled; uses the platform's built-in monospace stack.

### 2.1 Type Scale

| Role | Size | Weight | Line Height | Notes |
| :--- | :--- | :--- | :--- | :--- |
| micro/caption | 10–11px | 400 / 500 | 1.4–1.6 | timestamps, tabular metadata, badges |
| label | 12px | 500 | 1.4 | buttons, tabs, nav labels |
| body-sm | 13–14px | 400 | 1.5–1.6 | dense table cells, helper text |
| **body** | **16px** | 400 | 1.5–1.6 | the workhorse reading size |
| body-lg | 18–20px | 400 | 1.3–1.4 | card descriptions, subtitles |
| title | 22px | 500/600 | 1.2–1.3 | section titles, list item titles |
| subheading | 24–28px | 600 | 1.2 | page headers (`headlineMedium` 28/w400 today — migrate to 600) |
| heading | 32px+ | 600–700 | 1.1–1.2 | display moments; IRANYekan preferred ≥ 28px |

- Mirror the web type scale so hierarchy, sizes, weights, and line-heights match between app and portal.
- **Weight discipline** (Wispr Flow/Apple lesson): authority from *size* first — 400/500 at body sizes, 600 max for most headings, 700+ only for true display moments. Avoid `FontWeight.bold` as a default (today's `theme.dart` textTheme uses w400/w500 — keep it).
- For Persian text, **never** fall back to Latin-specific families; IRANSans/IRANYekan own all `fa` glyphs.

---

## 3. Motion & Micro-Interactions

Translate the web animation language into Flutter's animation system (mirrors `globals.css` utilities):

### 3.1 Standard Motion
- **Fade-in (`.animate-fade-in`)**: opacity `0 → 1`, translate `+20px Upward → 0`, over **0.8s**, ease-in-out — enter with `AnimatedOpacity` + `SlideTransition` (Offset(0, 0.02) → Offset.zero) or `TweenAnimationBuilder`.
- **Staggered reveal (`.animate-fade-in-delay`)**: `0.3s` delayed start over `1s` — multi-step content reveals (question lists, course grids), with per-item delay = `index * 0.05s` cap at 0.3s.
- **Hover/pressed states**: quick transitions (`duration: 200ms`), subtle scale (`0.98–1.02`) on interactive elements, matching `transition-all duration-200`.

### 3.2 Glassmorphism
- **Translucent navigation**: headers/toolbars use `backdrop-blur` over semi-transparent backgrounds — in Flutter: `BackdropFilter` + `ImageFilter.blur()`, tinted with the surface color at ~70–80% alpha. Used for app bars over scrollable content, never as a full-screen effect.

---

## 4. Layout & UX Architecture

### 4.1 Split-Screen (Artifacts / Chat)
The chat interface adapts in real time (mirrors the web split-screen canvas):
- **Single-pane chat**: centered, optimized for direct dialogue.
- **Split-pane (50/50)**: when a document or script is produced, conversation sits in one pane and the **Artifact Viewer** in the other (2-column, separator = border token).
- **Artifact toolbar**: zoom/fit, copy content, code execution, console output, diff view.

### 4.2 Admin Surfaces
- **Navigation shell**: sticky side nav (web) → `NavigationRail` / drawer on mobile; responsive top header.
- **Data presentation**: multi-column responsive tables with search filters, pagination, inline actions — dense row height, 12/13px text, hairline `--border` row separators (Linear-grade density).

### 4.3 Public Landing & Learning
- **Hero**: modern soft gradient (`from-blue-50 to-indigo-100` in web ≈ `#F8FDFE → #E8F4F9`) + high-contrast type.
- **Catalog grid**: responsive list (1 / 2 / 3 columns) with thumbnail placeholders, level badges, course metadata.
- **Discipline color taxonomy** (Gsap-inspired, adapted): categories get *semantic* hue accent — e.g. lessons = primary blue, quizzes = gold accent, exams = destructive-tinted or status colors — as *labels/badges*, never as large fills.

### 4.4 Right-to-Left (RTL) Support — MANDATORY
- App is **Persian-first**: `locale: fa_IR`, RTL default text direction.
- Use **bidirectional layout primitives**: `AlignmentDirectional`, `EdgeInsetsDirectional`, `Padding` with `Directionality`, `Row`/`Column` with textDirection-aware parents, `TextAlign.start/end` — instead of fixed `left`/`right`. Mirrors web's logical-property classes (`ms-*`, `pe-*`, `start-*`, `end-*`).
- Numeric/KaTeX display blocks stay **LTR even inside RTL contexts** (mirrors the web `.katex` override); wrap in `Directionality(textDirection: TextDirection.ltr)`.

---

## 5. Components

| Component | Key tokens | Behavior notes |
| :--- | :--- | :--- |
| **Primary button** `button-primary` | bg `{colors.primary}` (#2D38C8), text `{colors.primary-foreground}`, radius 8px (`rounded-md`), elevation layer 2 | One per view; dark mode `#4B64D9` |
| **Secondary button** `button-secondary` | bg `{colors.secondary}` (white), text `{colors.secondary-foreground}`, radius 8px, subtle border `{colors.border}` | paired beside primary |
| **Ghost / text button** `button-ghost` | transparent bg, text `{colors.primary}` (links) or `{colors.foreground}`, radius 8px, 200ms hover scale | nav & tertiary actions |
| **Destructive action** `button-destructive` | bg `{colors.destructive}`, text white, radius 8px | errors, deletes |
| **Card** `card` | bg `{colors.card}`, radius 14px (`radius-xl`), layered shadow (elevation 1–2) — no visible border | premium raised feel |
| **Input** `input` | bg `{colors.card}` / muted wash, radius 8px, 1px `{colors.border}`, focus ring `{colors.primary}` 2px | label 14/400, hint muted-foreground |
| **Badge / status chip** `badge` | full pill (999px), bg `{colors.muted}` or semantic (gold/blue/destructive), text 11–12px/500 | level badges, course status |
| **App bar** `app-bar` | glassmorphism (blur + surface @ 70–80%), title IRANSans 16/600 | shadow only on scroll |
| **Artifact viewer** `artifact-viewer` | bg `{surface.code}` (dark panel `#101D22`), mono font, 13–14px, LTR enforced | see 4.1 |
| **Curve/nav item** `nav-item` | text 14/500, active = `{colors.primary}` + pill highlight (muted bg, full radius) | `curved_navigation_bar` on mobile |

---

## Do's and Don'ts

### Do
- Use `IRANSans` for all Persian text (400 body / 500 UI / 600 headings); `IRANYekan` for **display moments ≥ 28px**; platform monospace for code/technical output.
- Stay in lockstep with the **web** `globals.css` tokens — never invent colors on mobile alone.
- Reserve `#2D38C8` (primary blue) for primary buttons, links, focus rings — one functional accent, Linear-style.
- Reserve `#FFCB00` (accent gold) for awards, highlights, and hover accents — **used sparingly** (Phantom/ElevenLabs discipline).
- Keep RTL default; use directional-aware layout primitives everywhere.
- Apply the **6/8/10/14px radius ladder** per the web calc chain; pills may go full-round for badges.
- Use layered shadows for card elevation; keep borders hairline (`--border`) and quiet.
- Enter content with the 0.8s fade-up; stagger multi-step reveals at 0.3s.

### Don't
- Don't introduce colors outside the token table — no arbitrary hex, no new hues (gradients limited to the hero wash).
- Don't use pure `#000000` / `#FFFFFF` for text or surfaces — the blue-tinted paper (`#F8FDFE`) and near-black (`#01070B`) are the warmth (Gsap/Apple lesson).
- Don't set `TextAlign.left` / fixed `left`/`right` offsets that break RTL mirroring.
- Don't under-specify dark-mode — every surface must have a dark token.
- Don't use heavy borders when layered shadows are the intended elevation language.
- Don't use `FontWeight.bold` liberally — authority comes from size and weight-pairing discipline (400→500→600→700 ladder).
- Don't let the gold accent become a second CTA color — blue is the only action color.

---

## Dart / Flutter Quick Reference

### Color Tokens (light + dark)

```dart
class JahatColors {
  static const Color background = Color(0xFFF8FDFE);
  static const Color backgroundDark = Color(0xFF01070B);
  static const Color foreground = Color(0xFF02141B);
  static const Color foregroundDark = Color(0xFFF5F9FB);
  static const Color card = Color(0xFFFFFFFF);
  static const Color cardDark = Color(0xFF101D22);
  static const Color primary = Color(0xFF2D38C8);
  static const Color primaryDark = Color(0xFF4B64D9);
  static const Color primaryForeground = Color(0xFFF8FDFE);
  static const Color secondary = Color(0xFFFFFFFF);
  static const Color muted = Color(0xFFE8F4F9);
  static const Color mutedDark = Color(0xFF071318);
  static const Color mutedForeground = Color(0xFF516770);
  static const Color mutedForegroundDark = Color(0xFF839298);
  static const Color accent = Color(0xFFFFCB00);
  static const Color accentDark = Color(0xFFFFD95A);
  static const Color destructive = Color(0xFFC53637);
  static const Color destructiveDark = Color(0xFFA12F2F);
  static const Color border = Color(0xFFD7E4E9);
  static const Color borderDark = Color(0xFF101D22);
}
```

> ⚠️ Current `lib/config/theme.dart` still uses the Material 3 baseline palette (`#1976D2` primary, `#FEFBFF` surface, `#90CAF9` dark primary). The tokens above are the target; migrate `M3Theme` constants to them so the app matches the web.

### Radius Tokens

```dart
const double radiusSm = 6;   // rounded-sm  (calc(var(--radius) - 4px))
const double radiusMd = 8;   // rounded-md  (calc(var(--radius) - 2px))
const double radiusLg = 10;  // rounded-lg  (base, 0.625rem)
const double radiusXl = 14;  // rounded-xl  (calc(var(--radius) + 4px))
const double radiusPill = 999; // full-round badges & chips
```

### App Root (RTL + IRANSans)

```dart
MaterialApp(
  locale: const Locale('fa', 'IR'),
  localizationsDelegates: GlobalMaterialLocalizations.delegates,
  supportedLocales: const [Locale('fa', 'IR'), Locale('en', 'US')],
  theme: ThemeData(
    fontFamily: 'IRANSans',
    colorScheme: const ColorScheme.light(
      primary: JahatColors.primary,
      secondary: JahatColors.secondary,
      surface: JahatColors.card,
      error: JahatColors.destructive,
    ),
    textTheme: const TextTheme().apply(
      bodyColor: JahatColors.foreground,
      displayColor: JahatColors.foreground,
    ),
  ),
  darkTheme: ThemeData(
    brightness: Brightness.dark,
    fontFamily: 'IRANSans',
    colorScheme: const ColorScheme.dark(
      primary: JahatColors.primaryDark,
      secondary: JahatColors.secondary,
      surface: JahatColors.cardDark,
      error: JahatColors.destructiveDark,
    ),
  ),
  // fa_IR locale resolves RTL automatically; keep bidirectional primitives anyway.
  home: const HomeScreen(),
);
```

### Fade-in (web → Flutter)

```dart
AnimatedOpacity(
  opacity: 1,
  duration: const Duration(milliseconds: 800),
  curve: Curves.easeInOut,
  child: const FadeTransitionedContent(), // translateY(20px)->0 via SlideTransition
);
```

---

## Similar Brands / Reference Systems

- **Web jahat portal** — the mobile app's canonical source of truth; every token, typeface, radius, and RTL behavior derives from it.
- **Wispr Flow** — editorial chamber rhythm: cream/dark section alternation, rounded containers, weight-400 display authority — the closest structural match for a reading-first education app.
- **Gsap** — category-color taxonomy and the "one chromatic accent per discipline" idea behind the accent-gold badges.
- **Linear / Vercel dark surfaces** — layered-shadow elevation, muted-foreground hierarchy, hairline borders for dark-mode admin tables.
- **ElevenLabs** — restrained warm canvas + single reserved accent; the discipline Jahat's gold accent follows.
- **shadcn/ui (Tailwind)** — the web admin panel's component vocabulary (cards, badges, destructive pills, focus rings) which the mobile admin surfaces mirror.

---

This design system keeps the mobile app and the web portal visually identical — shared palette, shared typefaces, shared RTL Persian-first orientation — while adapting each behavior to its native platform.