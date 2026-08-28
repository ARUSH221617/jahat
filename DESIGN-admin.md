# Samsung One UI Design System for Jahat Admin Panel

## 1. Design Philosophy & Aesthetic
- **Visual Identity**: Samsung One UI 6.x / Galaxy AI aesthetic.
- **Corner Radii & Squircles**:
  - Hero / Main Containers: `rounded-[32px]` or `rounded-[36px]`.
  - Cards & Panels: `rounded-[28px]`.
  - Buttons & Interactive Elements: `rounded-[24px]` or `rounded-full`.
  - Icons & Badges: `rounded-[18px]` or `rounded-[22px]`.
- **Color System**:
  - Primary One UI Blue: `#0381fe` (Hover: `#006bd1`, Light Tonal: `#e8f2ff`, Dark: `#0a2540`)
  - Galaxy Purple: `#7122fa` (Light: `#f2ebfe`, Dark: `#27144e`)
  - Teal/Emerald (Success): `#00c9a7` (Light: `#e6f9f5`, Dark: `#0f332c`)
  - Coral/Rose (Warning/Danger): `#ff647c` (Light: `#ffeef1`, Dark: `#3b181f`)
  - Amber (Alerts/Tokens): `#ffa100` (Light: `#fff6e5`, Dark: `#3b2a0c`)
- **Typography & Touch Focus**:
  - Font: IranSansWeb (FaNum) with clear visual hierarchy.
  - Large headings, comfortable padding (`p-6` to `p-8`), and distinct subheaders.
- **Surface Elevation & Contrast**:
  - Subtle borders (`border-border/60` or `border-border/80`).
  - Soft tonal backgrounds (`bg-gradient-to-b from-card to-muted/40`).
  - Clean shadows (`shadow-xs` hovering to `shadow-md`).

---

## 2. Core Modules Architecture in `/admin/ai`
The primary `/admin/ai` dashboard must feature the 8 central AI modules in a 4-column responsive grid with Samsung One UI rounded squircle cards:
1. **Planner & Content Calendar** (`/admin/planner`): Blue accent (`#0381fe`), calendar icon, scheduled jobs status badge.
2. **Prompt Studio & Presets** (`/admin/presets`): Purple accent (`#7122fa`), template engineering.
3. **Process Observatory & Runs** (`/admin/ai/runs`): Teal accent (`#00c9a7`), real-time telemetry, token metrics.
4. **Model Matrix & Task Router** (`/admin/settings/models`): Coral accent (`#ff647c`), multi-provider routing (OpenRouter, OpenAI, Claude, DeepSeek).
5. **Brand Memory & RAG** (`/admin/memory`): Blue accent (`#0381fe`), pgvector semantic knowledge chunks.
6. **SEO Intelligence** (`/admin/blog/intelligence`): Purple accent (`#7122fa`), entity relationships and knowledge graphs.
7. **MCP Tools Protocol** (`/admin/settings/mcp`): Teal accent (`#00c9a7`), context tools and server connections.
8. **Interactive AI Agent Chat** (`/chat`): Coral accent (`#ff647c`), multi-modal live chat & artifacts.

---

## 3. Component Specs

### 3.1 Header / Hero Banner
```tsx
<div className="rounded-[32px] bg-gradient-to-b from-card to-muted/40 border border-border/80 p-8 shadow-xs space-y-6">
  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
    <div className="space-y-2">
      <span className="text-[11px] font-bold tracking-widest text-[#0381fe] uppercase">
        Galaxy AI Experience • Samsung One UI
      </span>
      <h1 className="text-3xl font-extrabold tracking-tight text-foreground">
        مرکز مدیریت هوش مصنوعی جهت
      </h1>
      <p className="text-xs text-muted-foreground max-w-xl leading-relaxed">
        دسترسی سریع و طراحی متمرکز بر لمس برای ۸ ماژول هوش مصنوعی، ورکرها و پایپ‌لاین‌های اختصاصی.
      </p>
    </div>
    <div className="flex gap-3 shrink-0">
      <Link href="/admin/planner">
        <button className="px-6 py-3 rounded-[24px] bg-[#0381fe] hover:bg-[#006bd1] text-white text-xs font-bold shadow-xs transition flex items-center gap-2">
          <Calendar className="w-4 h-4" />
          <span>پلنر محتوا</span>
        </button>
      </Link>
    </div>
  </div>
</div>
```

### 3.2 Module Cards
```tsx
<div className="h-full rounded-[28px] bg-card border border-border/70 p-6 shadow-xs hover:shadow-md hover:border-[#0381fe]/60 transition duration-200 flex flex-col justify-between space-y-5">
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <div className={`p-4 rounded-[22px] ${item.accent} shadow-xs`}>
        <Icon className="w-6 h-6" />
      </div>
      <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-muted text-foreground border border-border/60">
        {item.badge}
      </span>
    </div>
    <div className="space-y-1">
      <h3 className="text-base font-bold text-foreground group-hover:text-[#0381fe] transition">
        {item.title}
      </h3>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {item.subtitle}
      </p>
    </div>
  </div>
  <div className="pt-3 border-t border-border/40 flex items-center justify-between text-xs font-bold text-[#0381fe]">
    <span>مشاهده ماژول</span>
    <ChevronLeft className="w-4 h-4 transform group-hover:-translate-x-1 transition" />
  </div>
</div>
```

---

## 4. Implementation Rules
- Replace the root `/admin/ai` interface (`AIDashboardClient.tsx` and `page.tsx`) with the One UI design.
- Remove temporary test routes (`/admin/ai/material3`, `/admin/ai/minimal`, `/admin/ai/shadcn`, `/admin/ai/google`, `/admin/ai/apple`, `/admin/ai/samsung`).
- Maintain full dynamic database statistics props and live links.
