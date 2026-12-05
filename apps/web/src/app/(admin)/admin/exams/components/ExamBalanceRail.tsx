"use client";

import * as React from "react";
import { Award, Clock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { FormField } from "./FormField";
import {
  formatTimestampFa,
  passScoreRatio,
  toFaNumber,
} from "./exam-form.utils";
import { EXAM_TYPE_CONFIG, type ExamTypeConfig } from "./exam-type-config";
import type { ExamFormApi } from "./use-exam-form";

const BLUE = "#0381fe";
const CORAL = "#ff647c";

/**
 * The sticky rail that weighs what the author builds. For exams it is
 * the dual mark-sheet/duel meters. For in-video checkpoints the timeline
 * lives on the video itself, so the rail keeps only what the video cannot
 * show: the XP on offer, the span of the pauses, and what is already saved.
 */
export function ExamBalanceRail({ form }: { form: ExamFormApi }) {
  const { values, totals, videoTotals } = form;
  const config = EXAM_TYPE_CONFIG[values.type];

  return config.questionMode === "video" ? (
    <VideoRail form={form} totals={videoTotals} />
  ) : (
    <ExamRail form={form} config={config} totals={totals} />
  );
}

/* ------------------------------ exam rail ----------------------------- */

function ExamRail({
  form,
  config,
  totals,
}: {
  form: ExamFormApi;
  config: ExamTypeConfig;
  totals: ExamFormApi["totals"];
}) {
  const { values, setField, errors, warnings } = form;

  const ratio = passScoreRatio(values.passScore, totals.maxScore);
  // A pass mark above the achievable total has no position on the track.
  // Park it at the end and flag it, so it reads as off-scale.
  const overScale = totals.maxScore > 0 && ratio > 1;
  const markerAt = totals.maxScore > 0 ? Math.min(Math.max(ratio, 0), 1) : 0;
  const isReady = warnings.length === 0 && totals.questionCount > 0;

  return (
    <aside
      aria-label="ترازوی آزمون"
      className="sticky top-24 space-y-5 rounded-[28px] border border-border/70 bg-card p-5 shadow-xs"
    >
      <header className="space-y-1">
        <h2 className="text-sm font-black tracking-tight text-foreground">ترازوی آزمون</h2>
        <p className="text-[11px] font-light leading-relaxed text-muted-foreground">
          {config.hasBoss
            ? "هر سوال دو بار حساب می‌شود: در کارنامه و در نبرد."
            : "مجموع بارم سوالات، همان نمرهٔ کل کارنامه است."}
        </p>
      </header>

      <Meter
        label="کارنامه"
        icon={<Award />}
        total={totals.maxScore}
        unit="نمره"
        color={BLUE}
        markerAt={config.hasPassScore ? markerAt : undefined}
        markerLabel="حدنصاب قبولی"
        markerValue={config.hasPassScore ? values.passScore : undefined}
        overScale={overScale}
      />

      {config.hasBoss ? (
        <Meter
          label="نبرد"
          icon={<Sparkles />}
          total={totals.totalDamage}
          unit="ضربه"
          color={CORAL}
        />
      ) : null}

      <p
        aria-live="polite"
        className={cn(
          "rounded-[18px] px-3.5 py-3 text-[11px] font-medium leading-relaxed",
          isReady ? "bg-[#e6f9f5] text-[#007a66]" : "bg-[#fff4e0] text-[#8a5600]",
        )}
      >
        {isReady
          ? `آزمون آماده است: ${toFaNumber(totals.questionCount)} سوال، ${toFaNumber(totals.maxScore)} نمره${
              config.hasBoss ? `، ${toFaNumber(totals.totalDamage)} ضربه` : ""
            }.`
          : warnings[0]}
      </p>

      {config.hasDuration || config.hasPassScore || config.hasExamXp ? (
        <div className="space-y-4 border-t border-border/50 pt-4">
          {config.hasDuration ? (
            <NumberField
              label="مدت آزمون (دقیقه)"
              error={errors.durationMin}
              value={values.durationMin}
              onChange={(n) => setField("durationMin", n)}
              min={1}
              step={1}
              icon={<Clock />}
            />
          ) : null}
          {config.hasPassScore ? (
            <NumberField
              label="حدنصاب قبولی (نمره)"
              hint="با مجموع بارم سوالات مقایسه می‌شود."
              error={errors.passScore}
              value={values.passScore}
              onChange={(n) => setField("passScore", n)}
              min={0}
              step={0.5}
            />
          ) : null}
          {config.hasExamXp ? (
            <NumberField
              label="امتیاز تجربه (XP)"
              error={errors.xpReward}
              value={values.xpReward}
              onChange={(n) => setField("xpReward", n)}
              min={0}
              step={1}
            />
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}

/* ------------------------------ video rail ---------------------------- */

function VideoRail({
  form,
  totals,
}: {
  form: ExamFormApi;
  totals: ExamFormApi["videoTotals"];
}) {
  const { warnings, lesson, video } = form;
  const isReady = warnings.length === 0 && totals.checkpointCount > 0;
  const savedCount = video.data?.existingQuizzes.length ?? 0;

  return (
    <aside
      aria-label="ترازوی آزمونک‌ها"
      className="sticky top-24 space-y-5 rounded-[28px] border border-border/70 bg-card p-5 shadow-xs"
    >
      <header className="space-y-1">
        <h2 className="text-sm font-black tracking-tight text-foreground">ترازوی آزمونک‌ها</h2>
        <p className="text-[11px] font-light leading-relaxed text-muted-foreground">
          هر توقف، جایی از ویدیوست که دانش‌آموز باید بسنجد چه آموخته است.
        </p>
      </header>

      <Meter
        label="امتیاز تجربه"
        icon={<Sparkles />}
        total={totals.totalXp}
        unit="XP"
        color={BLUE}
      />

      {/* The timeline itself lives on the video; the rail keeps the facts. */}
      <dl className="space-y-2 border-t border-border/50 pt-4 text-[11px]">
        <Fact label="درس" value={lesson ? lesson.title : "هنوز انتخاب نشده"} muted={!lesson} />
        <Fact
          label="بازهٔ توقف‌ها"
          value={
            totals.firstTimestampSec === null
              ? "—"
              : `${formatTimestampFa(totals.firstTimestampSec)} تا ${formatTimestampFa(totals.lastTimestampSec ?? 0)}`
          }
          dir="ltr"
        />
        <Fact
          label="آزمونک‌های ذخیره‌شدهٔ این درس"
          value={
            video.status === "loading"
              ? "در حال خواندن…"
              : video.status === "ready"
                ? `${toFaNumber(savedCount)} آزمونک`
                : "—"
          }
        />
      </dl>

      <p
        aria-live="polite"
        className={cn(
          "rounded-[18px] px-3.5 py-3 text-[11px] font-medium leading-relaxed",
          isReady ? "bg-[#e6f9f5] text-[#007a66]" : "bg-[#fff4e0] text-[#8a5600]",
        )}
      >
        {isReady
          ? `${
              totals.checkpointCount === 1
                ? `یک آزمونک در ${formatTimestampFa(totals.firstTimestampSec ?? 0)}`
                : `${toFaNumber(totals.checkpointCount)} آزمونک از ${formatTimestampFa(
                    totals.firstTimestampSec ?? 0,
                  )} تا ${formatTimestampFa(totals.lastTimestampSec ?? 0)}`
            }، ${toFaNumber(totals.totalXp)} امتیاز تجربه.`
          : warnings[0]}
      </p>
    </aside>
  );
}

/** One labelled fact in the rail's list. */
function Fact({
  label,
  value,
  muted,
  dir,
}: {
  label: string;
  value: string;
  muted?: boolean;
  dir?: "ltr";
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 font-medium text-muted-foreground">{label}</dt>
      <dd
        dir={dir}
        className={cn("min-w-0 truncate text-left font-bold tabular-nums text-foreground", muted && "font-normal text-muted-foreground")}
      >
        {value}
      </dd>
    </div>
  );
}

/**
 * One meter. The track's full width is the achievable total; the fill
 * always spans it, because the author builds the total itself. What
 * carries information is the threshold marker's position along it.
 * Without a marker the meter simply shows how much has been amassed.
 */
function Meter({
  label,
  icon,
  total,
  unit,
  color,
  markerAt,
  markerLabel,
  markerValue,
  overScale,
}: {
  label: string;
  icon: React.ReactNode;
  total: number;
  unit: string;
  color: string;
  markerAt?: number;
  markerLabel?: string;
  markerValue?: number;
  overScale?: boolean;
}) {
  const description =
    markerAt !== undefined && markerValue !== undefined
      ? `${label}: مجموع ${toFaNumber(total)} ${unit}، ${markerLabel} ${toFaNumber(markerValue)} ${unit}${
          overScale ? "، بالاتر از مجموع" : ""
        }`
      : `${label}: مجموع ${toFaNumber(total)} ${unit}`;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-foreground">
          <span
            aria-hidden="true"
            className="flex size-5 items-center justify-center rounded-[8px]"
            style={{ backgroundColor: `${color}1f`, color }}
          >
            {icon}
          </span>
          {label}
        </span>
        <span className="font-mono text-sm font-black tabular-nums text-foreground">
          {toFaNumber(total)}{' '}
          <span className="text-[10px] font-medium text-muted-foreground">{unit}</span>
        </span>
      </div>

      <div
        role="img"
        aria-label={description}
        className="relative h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none"
          style={{ width: "100%", backgroundColor: color, opacity: total > 0 ? 1 : 0.25 }}
        />
        {markerAt !== undefined ? (
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px] shadow-card",
              overScale && "bg-[#ffa100]",
            )}
            style={{
              // Logical so the marker reads from the start edge in RTL.
              insetInlineStart: `${markerAt * 100}%`,
            }}
          />
        ) : null}
        {overScale ? (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 end-0 w-1.5 bg-[#ffa100]"
          />
        ) : null}
      </div>

      {markerLabel && markerValue !== undefined ? (
        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
          <span>{markerLabel}</span>
          <span className={cn("font-bold", overScale ? "text-[#b37000]" : "text-foreground")}>
            {toFaNumber(markerValue)}
            {overScale ? " — بالاتر از مجموع" : ""}
          </span>
        </div>
      ) : null}
    </div>
  );
}

/** A labelled number input with the admin kit's styling. */
function NumberField({
  label,
  hint,
  error,
  value,
  onChange,
  min,
  step,
  icon,
}: {
  label: string;
  hint?: string;
  error?: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  step: number;
  icon?: React.ReactNode;
}) {
  const fallback = min;
  return (
    <FormField label={label} hint={hint} error={error}>
      {({ id, ...aria }) => (
        <div className="relative">
          {icon ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:size-4"
            >
              {icon}
            </span>
          ) : null}
          <input
            id={id}
            {...aria}
            type="number"
            inputMode={step < 1 ? "decimal" : "numeric"}
            min={min}
            step={step}
            value={value}
            onChange={(e) => {
              const raw = e.target.value;
              const parsed = step < 1 ? parseFloat(raw) : parseInt(raw, 10);
              onChange(Number.isNaN(parsed) ? fallback : parsed);
            }}
            className={cn(
              "h-11 w-full rounded-[20px] border border-border/70 bg-muted/30 pe-4 text-xs font-medium shadow-xs transition-all outline-none focus:border-[#0381fe] focus:ring-2 focus:ring-[#0381fe]/20 aria-invalid:border-[#ff647c] aria-invalid:ring-2 aria-invalid:ring-[#ff647c]/20",
              icon ? "ps-11" : "ps-4",
            )}
          />
        </div>
      )}
    </FormField>
  );
}
