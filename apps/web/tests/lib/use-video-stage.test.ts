/** @jest-environment node */

import {
  parseInteractiveLesson,
  type LessonVideoStageData,
} from "@/app/(admin)/admin/exams/components/use-video-stage";

const LESSON_ID = "lesson-1";

/** The shape GET /api/admin/lessons/:id/interactive answers with. */
function interactivePayload(overrides: Record<string, unknown> = {}) {
  return {
    lesson: {
      id: LESSON_ID,
      title: "جلسه دوم",
      thumbnailImage: "/thumb.jpg",
      videoUrl: "/legacy.mp4",
      duration: 11,
      chapter: { id: "ch1", title: "فصل اول", courseId: "c1", courseTitle: "دوره" },
      mediaAsset: {
        id: "m1",
        status: "READY",
        hlsMasterUrl: "/master.m3u8",
        thumbnailUrl: "/asset-thumb.jpg",
        durationSec: 627,
      },
      videoChapters: [
        { id: "vc1", title: "مقدمه", startTime: 0, endTime: 120 },
        { id: "vc2", title: "جمع‌بندی", startTime: 500 },
      ],
      inVideoQuizzes: [
        { id: "q1", timestampSec: 90, question: "حاصل ۲×۲؟" },
        { id: "q2", timestampSec: 300, question: "عدد ۷ اول است؟" },
      ],
      videoComments: [],
      ...overrides,
    },
  };
}

describe("parseInteractiveLesson", () => {
  it("reads a ready lesson the way the interactive studio resolves it", () => {
    expect(parseInteractiveLesson(interactivePayload(), LESSON_ID)).toEqual({
      lessonId: LESSON_ID,
      title: "جلسه دوم",
      // The ready HLS master wins over the legacy URL.
      src: "/master.m3u8",
      poster: "/thumb.jpg",
      // The encoded asset's real length wins over the stored minutes.
      durationSec: 627,
      chapters: [
        { id: "vc1", title: "مقدمه", startTime: 0, endTime: 120 },
        { id: "vc2", title: "جمع‌بندی", startTime: 500, endTime: undefined },
      ],
      existingQuizzes: [
        { id: "q1", timestampSec: 90, question: "حاصل ۲×۲؟" },
        { id: "q2", timestampSec: 300, question: "عدد ۷ اول است؟" },
      ],
    } satisfies LessonVideoStageData);
  });

  it("falls back to the legacy URL while the asset is not ready", () => {
    const result = parseInteractiveLesson(
      interactivePayload({
        mediaAsset: { status: "PROCESSING", hlsMasterUrl: null, durationSec: null },
      }),
      LESSON_ID,
    );
    expect(result.src).toBe("/legacy.mp4");
    // 11 stored minutes, in seconds.
    expect(result.durationSec).toBe(660);
  });

  it("reports a lesson without any video as src null", () => {
    const result = parseInteractiveLesson(
      interactivePayload({ videoUrl: null, mediaAsset: null }),
      LESSON_ID,
    );
    expect(result.src).toBeNull();
  });

  it("uses the asset's poster when the lesson has none", () => {
    const result = parseInteractiveLesson(
      interactivePayload({ thumbnailImage: null }),
      LESSON_ID,
    );
    expect(result.poster).toBe("/asset-thumb.jpg");
  });

  it("tolerates malformed entries without inventing markers", () => {
    const result = parseInteractiveLesson(
      interactivePayload({
        videoChapters: [null, { title: "بدون زمان" }, { id: "x", startTime: 10 }],
        inVideoQuizzes: ["nope", { timestampSec: 5 }, { id: "ok", timestampSec: -3 }],
      }),
      LESSON_ID,
    );
    // A chapter needs a title; a quiz needs an id.
    expect(result.chapters).toEqual([
      { id: undefined, title: "بدون زمان", startTime: 0, endTime: undefined },
    ]);
    expect(result.existingQuizzes).toEqual([{ id: "ok", timestampSec: 0, question: "" }]);
  });

  it("throws on a response that is not a lesson", () => {
    expect(() => parseInteractiveLesson(null, LESSON_ID)).toThrow();
    expect(() => parseInteractiveLesson({ error: "Lesson not found" }, LESSON_ID)).toThrow();
    expect(() => parseInteractiveLesson({ lesson: "redirect" }, LESSON_ID)).toThrow();
  });
});
