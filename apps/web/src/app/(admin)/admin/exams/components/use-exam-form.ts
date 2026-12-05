"use client";

import { useCallback, useMemo, useState } from "react";
import type {
  ExamBuilderType,
  ExamFormProps,
  ExamFormValues,
  FieldErrors,
  LessonOption,
  QuestionFormData,
} from "./exam-form.types";
import {
  computeTotals,
  computeVideoTotals,
  createBlankQuestion,
  reconcileQuestionsForType,
  toExamFormValues,
  toInitialQuestions,
} from "./exam-form.utils";
import { validateExam } from "./exam-form.validation";
import { useVideoStage } from "./use-video-stage";

type Field = keyof ExamFormValues;

export interface ExamFormState {
  values: ExamFormValues;
  questions: QuestionFormData[];
}

/** Which question the editor dialog is open for. `null` = closed. */
export interface EditorTarget {
  /** `localId` of the question being edited, or `null` to add a new one. */
  localId: string | null;
  /** Snapshot of the question when the dialog opened. */
  draft: QuestionFormData;
}

export function useExamForm({ initialData, courses }: ExamFormProps) {
  const [values, setValues] = useState<ExamFormValues>(() =>
    toExamFormValues(initialData),
  );
  const [questions, setQuestions] = useState<QuestionFormData[]>(() =>
    toInitialQuestions(initialData),
  );
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [editor, setEditor] = useState<EditorTarget | null>(null);

  /* ---------------------------- exam fields --------------------------- */

  const setField = useCallback(<K extends Field>(field: K, value: ExamFormValues[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
  }, []);

  /**
   * Switching the kind also adapts the question bank: in-video
   * checkpoints answer by tapping an option in the player, so written
   * types cannot survive the switch to or from it.
   */
  const setType = useCallback(
    (type: ExamBuilderType) => {
      setValues((prev) => (prev.type === type ? prev : { ...prev, type }));
      setQuestions((prev) => reconcileQuestionsForType(type, prev));
    },
    [],
  );

  /** The selected course's lessons, for the in-video lesson picker. */
  const lessons = useMemo(
    () => courses.find((c) => c.id === values.courseId)?.lessons ?? [],
    [courses, values.courseId],
  );

  const lesson = useMemo<LessonOption | null>(
    () => lessons.find((l) => l.id === values.lessonId) ?? null,
    [lessons, values.lessonId],
  );

  /** Picks a course; drops a lesson that the new course does not own. */
  const setCourse = useCallback(
    (courseId: string) => {
      setValues((prev) => {
        if (prev.courseId === courseId) return prev;
        const nextLessons = courses.find((c) => c.id === courseId)?.lessons ?? [];
        const keepsLesson = nextLessons.some((l) => l.id === prev.lessonId);
        return keepsLesson ? { ...prev, courseId } : { ...prev, courseId, lessonId: "" };
      });
    },
    [courses],
  );

  /* --------------------------- in-video stage ------------------------- */

  /** The lesson's player. Only fetches once a lesson is picked. */
  const video = useVideoStage(values.lessonId);
  const videoDuration = video.duration;
  const videoTime = video.currentTime;
  const isVideoKind = values.type === "IN_VIDEO";

  /* ----------------------------- questions ---------------------------- */

  const openAddQuestion = useCallback(() => {
    const draft = createBlankQuestion(questions.length);
    // A video checkpoint earns XP per correct tap, and opens on the
    // moment the author has seeked the lesson to.
    if (isVideoKind) {
      draft.score = 10;
      draft.timestampSec = Math.max(0, Math.floor(videoTime));
    }
    setEditor({ localId: null, draft });
  }, [questions.length, isVideoKind, videoTime]);

  const openEditQuestion = useCallback(
    (localId: string) => {
      const found = questions.find((q) => q.localId === localId);
      if (found) setEditor({ localId, draft: structuredClone(found) });
    },
    [questions],
  );

  const closeEditor = useCallback(() => setEditor(null), []);

  /** Inserts or replaces a question from the editor dialog. */
  const saveQuestion = useCallback(
    (draft: QuestionFormData, originalLocalId: string | null) => {
      setQuestions((prev) => {
        const index = prev.findIndex((q) => q.localId === originalLocalId);
        const next =
          index >= 0
            ? prev.map((q, i) => (i === index ? draft : q))
            : [...prev, draft];
        return next.map((q, i) => ({ ...q, order: i }));
      });
      setEditor(null);
    },
    [],
  );

  const removeQuestion = useCallback((localId: string) => {
    setQuestions((prev) =>
      prev.filter((q) => q.localId !== localId).map((q, i) => ({ ...q, order: i })),
    );
  }, []);

  const reorderQuestions = useCallback((activeId: string, overId: string) => {
    if (activeId === overId) return;
    setQuestions((prev) => {
      const from = prev.findIndex((q) => q.localId === activeId);
      const to = prev.findIndex((q) => q.localId === overId);
      if (from < 0 || to < 0) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next.map((q, i) => ({ ...q, order: i }));
    });
  }, []);

  /* ----------------------------- validation --------------------------- */

  const validation = useMemo(() => {
    // The player's own length is exact; the lesson's stored minutes stand
    // in until the stage has loaded.
    const storedSec = lesson?.durationMin ? lesson.durationMin * 60 : undefined;
    return validateExam(values, questions, {
      lessonDurationSec: videoDuration > 0 ? videoDuration : storedSec,
    });
  }, [values, questions, lesson, videoDuration]);
  const totals = useMemo(() => computeTotals(questions), [questions]);
  const videoTotals = useMemo(() => computeVideoTotals(questions), [questions]);

  /**
   * Field errors are hidden until the first submit attempt, so the author
   * is not greeted by a red form. Afterwards they update live.
   */
  const errors: FieldErrors = showAllErrors ? validation.errors : {};
  const hasErrors = Object.keys(validation.errors).length > 0;

  /** Reveals all field errors; reports whether the exam may be submitted. */
  const validateBeforeSubmit = useCallback(() => {
    setShowAllErrors(true);
    return Object.keys(validation.errors).length === 0;
  }, [validation]);

  /* ------------------------------- dirty ------------------------------ */

  const [savedSnapshot] = useState(() => JSON.stringify({ values, questions }));
  const isDirty = useMemo(
    () => JSON.stringify({ values, questions }) !== savedSnapshot,
    [values, questions, savedSnapshot],
  );

  return {
    values,
    setField,
    setType,
    setCourse,
    lessons,
    lesson,
    video,
    questions,
    editor,
    openAddQuestion,
    openEditQuestion,
    closeEditor,
    saveQuestion,
    removeQuestion,
    reorderQuestions,
    errors,
    warnings: validation.warnings,
    hasErrors,
    validateBeforeSubmit,
    totals,
    videoTotals,
    isDirty,
  };
}

export type ExamFormApi = ReturnType<typeof useExamForm>;
