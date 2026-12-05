"use client";

import { useId } from "react";
import { BookOpen, MonitorPlay } from "lucide-react";
import { Input } from "@/components/ui/admin/input";
import { Label } from "@/components/ui/admin/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/admin/select";
import { Switch } from "@/components/ui/admin/switch";
import { Textarea } from "@/components/ui/admin/textarea";
import { EXAM_DIFFICULTIES } from "@/lib/constants/bosses";
import type { CourseOption, ExamDifficulty } from "../exam-form.types";
import { EXAM_TYPE_CONFIG, EXAM_TYPE_LIST } from "../exam-type-config";
import { CoursePicker } from "../CoursePicker";
import { LessonPicker } from "../LessonPicker";
import { FormField } from "../FormField";
import { FormSection } from "../FormSection";
import type { ExamFormApi } from "../use-exam-form";

export function BasicsSection({
  form,
  courses,
  isEditing = false,
}: {
  form: ExamFormApi;
  courses: CourseOption[];
  /** Existing exams cannot become checkpoints; `IN_VIDEO` is create-only. */
  isEditing?: boolean;
}) {
  const { values, setField, setType, setCourse, lessons, errors } = form;
  const config = EXAM_TYPE_CONFIG[values.type];
  const isVideo = config.questionMode === "video";
  const switchId = useId();
  const hintId = useId();

  // Kinds the author can switch to here. An exam being edited keeps its
  // `Exam` row; the checkpoint kind is only for new assessments.
  const typeOptions = EXAM_TYPE_LIST.filter(
    (option) => !isEditing || option.value !== "IN_VIDEO",
  );

  return (
    <FormSection
      icon={isVideo ? <MonitorPlay /> : <BookOpen />}
      title={isVideo ? "درس ویدیویی" : "مشخصات آزمون"}
      description={
        isVideo
          ? "دوره و درسی که آزمونک‌ها در ویدیوی آن قرار می‌گیرند."
          : "دوره‌ای که این آزمون به آن تعلق دارد، عنوان و راهنمای شرکت در آن."
      }
    >
      <div className="space-y-5">
        <FormField label="دوره آموزشی" error={errors.courseId}>
          {({ id, ...aria }) => (
            <CoursePicker
              id={id}
              courses={courses}
              value={values.courseId}
              onChange={setCourse}
              invalid={aria["aria-invalid"]}
              describedBy={aria["aria-describedby"]}
            />
          )}
        </FormField>

        {isVideo ? (
          <FormField label="درس ویدیویی" error={errors.lessonId}>
            {({ id, ...aria }) => (
              <LessonPicker
                id={id}
                lessons={lessons}
                value={values.lessonId}
                onChange={(lessonId) => setField("lessonId", lessonId)}
                invalid={aria["aria-invalid"]}
                describedBy={aria["aria-describedby"]}
                emptyHint={
                  values.courseId
                    ? "این دوره هنوز درسی ندارد"
                    : "برای دیدن درس‌ها، ابتدا دوره را انتخاب کنید"
                }
              />
            )}
          </FormField>
        ) : null}

        {config.hasTitle ? (
          <FormField label="عنوان آزمون" error={errors.title}>
            {({ id, ...aria }) => (
              <Input
                id={id}
                {...aria}
                value={values.title}
                onChange={(e) => setField("title", e.target.value)}
                placeholder="مثال: کوییز فصل دوم — ماتریس‌ها و دترمینان"
              />
            )}
          </FormField>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label={isVideo ? "نوع ارزیابی" : "نوع آزمون"}>
            {({ id, ...aria }) => (
              <>
                <Select
                  value={values.type}
                  onValueChange={(v) => setType(v as typeof values.type)}
                >
                  <SelectTrigger id={id} {...aria} aria-describedby={hintId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {typeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p id={hintId} className="text-[11px] leading-relaxed text-muted-foreground">
                  {config.hint}
                </p>
              </>
            )}
          </FormField>

          {config.hasDifficulty ? (
            <FormField label="سطح دشواری">
              {({ id, ...aria }) => (
                <Select
                  value={values.difficulty}
                  onValueChange={(v) => setField("difficulty", v as ExamDifficulty)}
                  disabled={values.isRandomDiff}
                >
                  <SelectTrigger id={id} {...aria}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXAM_DIFFICULTIES.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
          ) : null}
        </div>

        {config.hasDescription ? (
          <FormField label="توضیحات و راهنمای شرکت در آزمون" optional>
            {({ id, ...aria }) => (
              <Textarea
                id={id}
                {...aria}
                value={values.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="دستورالعمل آزمون، ابزارهای مجاز و نکات مهم برای دانش‌آموز…"
                className="min-h-24 rounded-[20px]"
              />
            )}
          </FormField>
        ) : null}

        {config.hasAdaptiveDiff ? (
          <div className="flex items-center justify-between gap-4 rounded-[20px] border border-border/50 bg-muted/30 p-4">
            <div className="space-y-1">
              <Label
                htmlFor={switchId}
                className="cursor-pointer text-xs font-bold text-foreground"
              >
                سطح دشواری تطبیقی
              </Label>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                تنظیم چالش متغیر برای هر دانش‌آموز بر اساس پیشینه پاسخ‌دهی.
              </p>
            </div>
            <Switch
              id={switchId}
              checked={values.isRandomDiff}
              onCheckedChange={(checked) => setField("isRandomDiff", checked)}
            />
          </div>
        ) : null}
      </div>
    </FormSection>
  );
}
