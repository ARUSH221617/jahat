# Jahat Platform UI Guidelines & Visual Tokens

This document establishes the visual design system, token architectures, color spaces, component radii, and typography rules for the Jahat web portal, administrative cockpit, and mobile applications.

---

## 1. Web Portal Design System (Tailwind CSS v4 & OKLCH)

The web application standardizes on **Tailwind CSS v4** using **OKLCH** color coordinates for perceptual uniformity.

### 1.1 Color Tokens (`apps/web/src/app/globals.css`)

```css
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-accent: var(--accent);
  --color-destructive: var(--destructive);
  --font-sans: "IRANSans", sans-serif;
  --radius-sm: calc(var(--radius) - 4px); /* 6px */
  --radius-md: calc(var(--radius) - 2px); /* 8px */
  --radius-lg: var(--radius);              /* 10px */
  --radius-xl: calc(var(--radius) + 4px); /* 14px */
}

:root {
  --radius: 0.625rem;
  --background: oklch(0.99 0.005 225);
  --foreground: oklch(0.18 0.03 225);
  --card: oklch(1 0 0);
  --primary: oklch(0.4417 0.2176 270.3); /* #2d38c8 - Jahat Blue */
  --primary-foreground: oklch(0.99 0.005 225);
  --secondary: oklch(1 0 0);
  --muted: oklch(0.96 0.015 225);
  --muted-foreground: oklch(0.5 0.03 225);
  --accent: oklch(0.8633 0.1764 89.91); /* #ffcb00 - Gold */
  --destructive: oklch(0.55 0.18 25);
  --border: oklch(0.91 0.015 225);
}

.dark {
  --background: oklch(0.12 0.02 225);
  --foreground: oklch(0.98 0.005 225);
  --card: oklch(0.16 0.02 225);
  --primary: oklch(0.55 0.18 270.3);
  --accent: oklch(0.90 0.15 89.91);
  --destructive: oklch(0.48 0.15 25);
  --border: oklch(0.22 0.02 225);
}
```

---

## 2. Admin Panel: Samsung One UI 6.x System (`DESIGN-admin.md`)

The administrative and AI management interface (`/admin`) employs Samsung One UI squircle geometry and touch-friendly padding.

### 2.1 Geometry & Radii
- **Hero Containers & Banners**: `rounded-[32px]` or `rounded-[36px]`.
- **Dashboard Cards & Panels**: `rounded-[28px]`.
- **Action Buttons**: `rounded-[24px]` or `rounded-full`.
- **Badges & Module Icons**: `rounded-[18px]` to `rounded-[22px]`.

### 2.2 Palette Tokens
- **One UI Blue**: `#0381fe` (Hover: `#006bd1`, Light Tonal: `#e8f2ff`, Dark: `#0a2540`).
- **Galaxy Purple**: `#7122fa` (Light: `#f2ebfe`, Dark: `#27144e`).
- **Teal / Emerald (Success)**: `#00c9a7` (Light: `#e6f9f5`, Dark: `#0f332c`).
- **Coral / Rose (Warning/Destructive)**: `#ff647c` (Light: `#ffeef1`, Dark: `#3b181f`).
- **Amber (Alerts / Tokens)**: `#ffa100` (Light: `#fff6e5`, Dark: `#3b2a0c`).

---

## 3. Mobile: Living World & Mood Tokens (`apps/jahat_app`)

### 3.1 Base Palette (`JahatColors`)
- **Background**: Light `#F8FDFE` (Editorial Paper), Dark `#01070B` (Night Ocean).
- **Foreground**: Light `#02141B`, Dark `#F5F9FB`.
- **Primary**: Light `#2D38C8`, Dark `#4B64D9`.
- **Gold Accent (XP/Stars)**: Light `#FFCB00`, Dark `#FFD95A`.
- **Gamification Status Colors**:
  - `Node Completed`: `#10B981` (Emerald) + Gold Stars
  - `Node Active`: `#2D38C8` + Pulsing Glow
  - `Node Locked`: `#94A3B8` (Slate 400)
  - `Boss Battle`: `#8B5CF6` (Purple) to `#EF4444` (Crimson)
  - `Streak Flame`: `#F97316` (Orange) to `#EF4444`

### 3.2 The 3-Mood System (`JahatMoodTheme`)
1. **`study` (Calm Surface)**:
   - Reading, syllabus list view, remediation, chat, settings.
   - Low sensory stimulation, high contrast, clean typography.
2. **`arena` (Conflict Surface)**:
   - Interactive video player, boss battle combat, timed examinations.
   - Dark background (`#01070B`), neon accents, high tension.
3. **`world` (Celebratory Surface)**:
   - Pet sanctuary, skill tree, level-up celebrations, mascot dialogue.
   - Ambient gradient, expressive particles, character animations.

---

## 4. Typography & RTL Layout Mandates

### 4.1 Font Family Stacks
1. **`IRANSansWeb (FaNum)`**:
   - Primary typeface for all body paragraphs, form inputs, button labels, and quiz questions.
   - Numbers are rendered with Persian glyphs (FaNum).
2. **`IRANYekan`**:
   - Display typeface for landing page heroes, XP banners, level cards, and boss battle titles.
3. **System Monospace**:
   - For code blocks, JSON artifacts, video timestamps (`04:15`), and invoice tracking codes.

### 4.2 Right-to-Left (RTL) Layout Standards
- Root HTML sets `dir="rtl"` and `lang="fa"`. Flutter root wraps in `Directionality(textDirection: TextDirection.rtl)`.
- Use CSS logical properties exclusively:
  - `margin-inline-start` / `margin-inline-end` instead of `margin-left` / `margin-right`.
  - `padding-inline-start` / `padding-inline-end` instead of `padding-left` / `padding-right`.
- In Flutter, use `EdgeInsetsDirectional.start / end` and `AlignmentDirectional`.

### 4.3 Strict Left-to-Right (LTR) Exemptions
To preserve global cognitive media standards:
1. **Video Player Seekbar**: The timeline scrubber and time indicators (`02:15 / 10:00`) **MUST REMAIN STRICTLY LTR**. Zero is on the left, advancing to the right.
2. **Audio Waveforms & Scrubbers**: Waveform scrubbers and voice message players flow left to right.
3. **KaTeX & LaTeX Formulas**: Mathematical expressions and code snippets must be isolated via `<bdi>` or `Directionality(textDirection: TextDirection.ltr)` to prevent punctuation inversion.
