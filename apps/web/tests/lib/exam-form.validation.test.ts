/** @jest-environment node */

import type { QuestionFormData } from "@/app/(admin)/admin/exams/components/exam-form.types";
import {
  questionFieldPath,
  validateExam,
  validateQuestion,
} from "@/app/(admin)/admin/exams/components/exam-form.validation";
import { DEFAULT_EXAM_VALUES } from "@/app/(admin)/admin/exams/components/exam-form.utils";

jest.mock("@/lib/constants/bosses", () => ({}));

function question(overrides: Partial<QuestionFormData> = {}): QuestionFormData {
  return {
    localId: "local-1",
    questionText: "۲ + ۲ چند است؟",
    type: "MULTIPLE_CHOICE",
    submissionType: "IN_APP_INPUT",
    options: [
      { id: "1", text: "۳" },
      { id: "2", text: "۴" },
    ],
    correctAnswer: "2",
    score: 1,
    damagePoints: 20,
    order: 0,
    ...overrides,
  };
}

describe("validateQuestion", () => {
  it("accepts a well-formed multiple-choice question", () => {
    expect(validateQuestion(question())).toEqual({});
  });

  it("rejects a blank question text", () => {
    const errors = validateQuestion(question({ questionText: "   " }));
    expect(errors.questionText).toBe("متن سوال را بنویسید");
  });

  it("rejects a multiple-choice question with fewer than two filled options", () => {
    const errors = validateQuestion(
      question({
        options: [
          { id: "1", text: "تنها گزینه" },
          { id: "2", text: "" },
        ],
        correctAnswer: "1",
      }),
    );
    expect(errors.options).toBeDefined();
  });

  it("rejects a multiple-choice question with no marked option", () => {
    const errors = validateQuestion(question({ correctAnswer: null }));
    expect(errors.correctAnswer).toBe("گزینه صحیح را انتخاب کنید");
  });

  it("rejects a marked option that is itself blank", () => {
    const errors = validateQuestion(
      question({
        options: [
          { id: "1", text: "" },
          { id: "2", text: "۴" },
        ],
        correctAnswer: "1",
      }),
    );
    expect(errors.correctAnswer).toBe("گزینه صحیح نمی‌تواند خالی باشد");
  });

  it("rejects a true/false question with a non-boolean answer", () => {
    const errors = validateQuestion(
      question({ type: "TRUE_FALSE", correctAnswer: "2" }),
    );
    expect(errors.correctAnswer).toBeDefined();
  });

  it("does not require an answer for written question types", () => {
    expect(validateQuestion(question({ type: "DESCRIPTIVE", correctAnswer: null, options: [] }))).toEqual({});
    expect(validateQuestion(question({ type: "SHORT_ANSWER", correctAnswer: null, options: [] }))).toEqual({});
  });

  it("rejects negative scores and damage", () => {
    expect(validateQuestion(question({ score: -1 })).score).toBeDefined();
    expect(validateQuestion(question({ damagePoints: -5 })).damagePoints).toBeDefined();
  });
});

describe("validateExam", () => {
  // passScore 1 is reachable against a single 1-point question; the
  // 50 default is exactly what the warning below exists for.
  const valid = { ...DEFAULT_EXAM_VALUES, courseId: "c1", title: "آزمون فصل دوم", passScore: 1 };

  it("passes a complete exam with no errors", () => {
    const result = validateExam(valid, [question()]);
    expect(result.errors).toEqual({});
    expect(result.warnings).toEqual([]);
  });

  it("requires a title", () => {
    expect(validateExam({ ...valid, title: " " }, [question()]).errors.title).toBeDefined();
    expect(validateExam({ ...valid, title: "ا" }, [question()]).errors.title).toBeDefined();
  });

  it("requires a course", () => {
    expect(validateExam({ ...valid, courseId: "" }, [question()]).errors.courseId).toBeDefined();
  });

  it("does not block an exam with no questions, but warns", () => {
    const result = validateExam(valid, []);
    expect(result.errors).toEqual({});
    expect(result.warnings).toHaveLength(1);
  });

  it("warns when the pass mark is above the achievable total", () => {
    const result = validateExam({ ...valid, passScore: 50 }, [question()]);
    expect(result.errors).toEqual({});
    expect(result.warnings).toHaveLength(1);
  });

  it("does not warn when the pass mark is reachable", () => {
    const result = validateExam(valid, [question()]);
    expect(result.warnings).toEqual([]);
  });

  it("keys question errors by their position so the row can be flagged", () => {
    const result = validateExam(valid, [
      question(),
      question({ questionText: "" }),
    ]);
    expect(Object.keys(result.errors)).toEqual([
      questionFieldPath(1, "questionText"),
    ]);
  });

  it("rejects non-positive duration and negative rewards", () => {
    const result = validateExam(
      { ...valid, durationMin: 0, passScore: -1, xpReward: -1 },
      [question()],
    );
    expect(result.errors.durationMin).toBeDefined();
    expect(result.errors.passScore).toBeDefined();
    expect(result.errors.xpReward).toBeDefined();
  });

  describe("in-video checkpoints", () => {
    const video = {
      ...DEFAULT_EXAM_VALUES,
      type: "IN_VIDEO" as const,
      courseId: "c1",
      lessonId: "l1",
    };

    it("requires a lesson but no title", () => {
      expect(validateExam({ ...video, lessonId: "" }, [question()]).errors.lessonId).toBeDefined();
      const titled = validateExam({ ...video, title: "" }, [question()]);
      expect(titled.errors.title).toBeUndefined();
      expect(titled.errors).toEqual({});
    });

    it("does not warn about a pass mark it does not have", () => {
      const result = validateExam({ ...video, passScore: 999 }, [question()]);
      expect(result.warnings).toEqual([]);
    });

    it("rejects an unclear or negative timestamp", () => {
      expect(
        validateExam(video, [question({ timestampSec: -1 })]).errors[
          questionFieldPath(0, "timestampSec")
        ],
      ).toBeDefined();
      expect(
        validateExam(video, [question({ timestampSec: 90.5 })]).errors[
          questionFieldPath(0, "timestampSec")
        ],
      ).toBeDefined();
    });

    it("accepts a checkpoint at second zero", () => {
      const result = validateExam(video, [question({ timestampSec: 0 })]);
      expect(result.errors).toEqual({});
    });

    it("warns when a checkpoint lands after the video's end", () => {
      const result = validateExam(
        video,
        [question({ timestampSec: 3600 })],
        { lessonDurationSec: 45 * 60 },
      );
      expect(result.errors).toEqual({});
      expect(result.warnings).toHaveLength(1);
    });

    it("warns when there are no checkpoints at all", () => {
      const result = validateExam(video, []);
      expect(result.warnings).toHaveLength(1);
    });
  });
});
