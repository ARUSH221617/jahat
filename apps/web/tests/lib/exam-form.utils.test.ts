/** @jest-environment node */

import {
  answerForType,
  buildExamPayload,
  buildInVideoQuizPayloads,
  computeTotals,
  computeVideoTotals,
  createOptionId,
  formatTimestamp,
  formatZodDetails,
  normaliseOptions,
  parseTimestamp,
  passScoreRatio,
  readApiError,
  reconcileQuestionsForType,
  sortCheckpointsByTime,
  toFaNumber,
  toExamFormValues,
  toInitialQuestions,
} from "@/app/(admin)/admin/exams/components/exam-form.utils";
import { DEFAULT_EXAM_VALUES } from "@/app/(admin)/admin/exams/components/exam-form.utils";

jest.mock("@/lib/constants/bosses", () => ({}));

describe("exam-form.utils", () => {
  describe("createOptionId", () => {
    it("never returns an id that is already in use", () => {
      // The exact sequence that used to produce a duplicate: remove the
      // third of four options, then add one. length + 1 would be "4".
      const afterRemove = [
        { id: "1", text: "a" },
        { id: "2", text: "b" },
        { id: "4", text: "d" },
      ];
      expect(createOptionId(afterRemove)).toBe("5");
    });

    it("continues past several taken ids", () => {
      const used = [
        { id: "3", text: "" },
        { id: "4", text: "" },
      ];
      expect(createOptionId(used)).toBe("5");
    });

    it("starts at one for an empty list", () => {
      expect(createOptionId([])).toBe("1");
    });
  });

  describe("answerForType", () => {
    const options = [
      { id: "2", text: "a" },
      { id: "3", text: "b" },
      { id: "5", text: "c" },
    ];

    it("keeps a multiple-choice answer that still points at an option", () => {
      expect(answerForType("MULTIPLE_CHOICE", "3", options)).toBe("3");
    });

    it("falls back to the first option when the answer matches none", () => {
      // Previously this forced "1", which no option had.
      expect(answerForType("MULTIPLE_CHOICE", "1", options)).toBe("2");
    });

    it("maps true/false onto a valid value", () => {
      expect(answerForType("TRUE_FALSE", "3", options)).toBe("true");
      expect(answerForType("TRUE_FALSE", "false", options)).toBe("false");
    });

    it("clears the answer for written types", () => {
      expect(answerForType("SHORT_ANSWER", "3", options)).toBeNull();
      expect(answerForType("DESCRIPTIVE", "true", options)).toBeNull();
    });
  });

  describe("normaliseOptions", () => {
    it("passes through { id, text } options", () => {
      expect(normaliseOptions([{ id: "1", text: "a" }])).toEqual([
        { id: "1", text: "a" },
      ]);
    });

    it("gives plain-string options (legacy exams) stable ids", () => {
      expect(normaliseOptions(["a", "b"])).toEqual([
        { id: "1", text: "a" },
        { id: "2", text: "b" },
      ]);
    });

    it("returns an empty array for missing options", () => {
      expect(normaliseOptions(null)).toEqual([]);
      expect(normaliseOptions(undefined)).toEqual([]);
    });
  });

  describe("computeTotals", () => {
    it("sums scores and damage and counts questions", () => {
      const questions = [
        { score: 1, damagePoints: 20 },
        { score: 1.5, damagePoints: 30 },
        { score: 0.5, damagePoints: 10 },
      ];
      expect(computeTotals(questions as never)).toEqual({
        questionCount: 3,
        maxScore: 3,
        totalDamage: 60,
      });
    });

    it("treats missing numbers as zero", () => {
      expect(computeTotals([{ score: undefined, damagePoints: null }] as never)).toEqual({
        questionCount: 1,
        maxScore: 0,
        totalDamage: 0,
      });
    });
  });

  describe("passScoreRatio", () => {
    it("is the pass mark over the achievable total", () => {
      expect(passScoreRatio(5, 20)).toBe(0.25);
    });

    it("exceeds one when the pass mark is unreachable", () => {
      expect(passScoreRatio(50, 10)).toBe(5);
    });

    it("is zero when there is nothing to score", () => {
      expect(passScoreRatio(50, 0)).toBe(0);
    });
  });

  describe("toExamFormValues", () => {
    it("leaves the course empty for a new exam so it is chosen on purpose", () => {
      expect(toExamFormValues().courseId).toBe("");
      expect(toExamFormValues()).toEqual(DEFAULT_EXAM_VALUES);
    });
  });

  describe("toInitialQuestions", () => {
    it("orders by the stored order and re-indexes from zero", () => {
      const result = toInitialQuestions({
        id: "e1",
        courseId: "c1",
        title: "t",
        type: "CHAPTER_EXAM",
        difficulty: "MEDIUM",
        isRandomDiff: false,
        bossType: null,
        isRandomBoss: false,
        durationMin: 30,
        passScore: 50,
        xpReward: 100,
        questions: [
          { id: "b", questionText: "second", type: "SHORT_ANSWER", submissionType: "IN_APP_INPUT", score: 1, damagePoints: 20, order: 7 },
          { id: "a", questionText: "first", type: "SHORT_ANSWER", submissionType: "IN_APP_INPUT", score: 1, damagePoints: 20, order: 2 },
        ],
      });
      expect(result.map((q) => q.id)).toEqual(["a", "b"]);
      expect(result.map((q) => q.order)).toEqual([0, 1]);
    });

    it("gives every question a distinct local id", () => {
      const result = toInitialQuestions({
        id: "e1",
        courseId: "c1",
        title: "t",
        type: "CHAPTER_EXAM",
        difficulty: "MEDIUM",
        isRandomDiff: false,
        bossType: null,
        isRandomBoss: false,
        durationMin: 30,
        passScore: 50,
        xpReward: 100,
        questions: [
          { id: "a", questionText: "x", type: "SHORT_ANSWER", submissionType: "IN_APP_INPUT", score: 1, damagePoints: 20, order: 0 },
          { id: "b", questionText: "y", type: "SHORT_ANSWER", submissionType: "IN_APP_INPUT", score: 1, damagePoints: 20, order: 1 },
        ],
      });
      expect(new Set(result.map((q) => q.localId)).size).toBe(2);
    });

    it("returns an empty list when there are no questions", () => {
      expect(toInitialQuestions(undefined)).toEqual([]);
    });
  });

  describe("buildExamPayload", () => {
    it("matches the wire shape and drops local-only fields", () => {
      const payload = buildExamPayload(
        { ...DEFAULT_EXAM_VALUES, courseId: "c1", title: "T", description: "" },
        [
          {
            localId: "local-1",
            questionText: "q",
            type: "TRUE_FALSE",
            submissionType: "IN_APP_INPUT",
            correctAnswer: "true",
            score: 1,
            damagePoints: 20,
            order: 4,
          },
        ],
      );

      expect(payload).toEqual({
        courseId: "c1",
        title: "T",
        description: null,
        type: "CHAPTER_EXAM",
        difficulty: "MEDIUM",
        isRandomDiff: false,
        bossType: null,
        isRandomBoss: false,
        durationMin: 30,
        passScore: 50,
        xpReward: 100,
        questions: [
          {
            questionText: "q",
            type: "TRUE_FALSE",
            submissionType: "IN_APP_INPUT",
            correctAnswer: "true",
            score: 1,
            damagePoints: 20,
            order: 0,
          },
        ],
      });
      expect(payload.questions[0]).not.toHaveProperty("localId");
    });

    it("never sends the checkpoint-only timestamp to the exam API", () => {
      const payload = buildExamPayload(DEFAULT_EXAM_VALUES, [
        {
          localId: "local-1",
          questionText: "q",
          type: "TRUE_FALSE",
          submissionType: "IN_APP_INPUT",
          correctAnswer: "true",
          score: 1,
          damagePoints: 20,
          order: 0,
          timestampSec: 765,
        },
      ]);
      expect(payload.questions[0]).not.toHaveProperty("timestampSec");
    });

    it("sends a null boss when the boss is random", () => {
      const payload = buildExamPayload(
        { ...DEFAULT_EXAM_VALUES, isRandomBoss: true, bossType: "MATH_GOLEM" },
        [],
      );
      expect(payload.bossType).toBeNull();
      expect(payload.isRandomBoss).toBe(true);
    });
  });

  describe("formatZodDetails", () => {
    it("names the field for a top-level issue", () => {
      const details = { title: { _errors: ["عنوان آزمون الزامی است"] } };
      expect(formatZodDetails(details)).toEqual([
        "عنوان: عنوان آزمون الزامی است",
      ]);
    });

    it("names the question and field for a nested issue", () => {
      const details = {
        questions: {
          "2": { questionText: { _errors: ["متن سوال الزامی است"] } },
        },
      };
      expect(formatZodDetails(details)).toEqual([
        "سوال ۳، متن سوال: متن سوال الزامی است",
      ]);
    });

    it("returns nothing for an empty or malformed payload", () => {
      expect(formatZodDetails(undefined)).toEqual([]);
      expect(formatZodDetails({})).toEqual([]);
    });
  });

  describe("readApiError", () => {
    it("reads a JSON error with details", async () => {
      const res = new Response(
        JSON.stringify({
          error: "داده‌های ورودی معتبر نیستند",
          details: { title: { _errors: ["کوتاه است"] } },
        }),
        { status: 400 },
      );
      const result = await readApiError(res);
      expect(result.message).toBe("داده‌های ورودی معتبر نیستند");
      expect(result.details).toEqual(["عنوان: کوتاه است"]);
    });

    it("does not surface the server's internal message on a 500", async () => {
      const res = new Response(
        JSON.stringify({ error: "Failed to create exam", message: "prisma P2003 ..." }),
        { status: 500 },
      );
      const result = await readApiError(res);
      expect(result.message).toBe("Failed to create exam");
      expect(result.details).toEqual([]);
    });

    it("returns a readable message for an HTML error page", async () => {
      const res = new Response("<html>502 Bad Gateway</html>", { status: 502 });
      const result = await readApiError(res);
      expect(result.message).toBe("سرور با خطای ۵۰۲ پاسخ داد");
    });

    it("returns a readable message for an empty body", async () => {
      const res = new Response("", { status: 503 });
      const result = await readApiError(res);
      expect(result.message).toBe("سرور با خطای ۵۰۳ پاسخ داد");
    });
  });

  describe("toFaNumber", () => {
    it("uses Persian digits", () => {
      expect(toFaNumber(12)).toBe("۱۲");
      expect(toFaNumber(1234)).toBe("۱٬۲۳۴");
    });

    it("keeps decimals", () => {
      expect(toFaNumber(7.5)).toBe("۷٫۵");
    });
  });

  describe("reconcileQuestionsForType", () => {
    it("leaves exam questions untouched for exam kinds", () => {
      const questions = [
        { localId: "a", type: "DESCRIPTIVE", submissionType: "PAPER_UPLOAD" },
      ];
      expect(reconcileQuestionsForType("CHAPTER_EXAM", questions as never)).toEqual(questions);
    });

    it("switches written types to multiple choice for in-video checkpoints", () => {
      const result = reconcileQuestionsForType("IN_VIDEO", [
        {
          localId: "a",
          questionText: "q",
          type: "DESCRIPTIVE",
          submissionType: "PAPER_UPLOAD",
          options: [
            { id: "1", text: "اول" },
            { id: "2", text: "دوم" },
          ],
          correctAnswer: null,
          score: 1,
          damagePoints: 20,
          order: 0,
        },
      ] as never);
      expect(result[0].type).toBe("MULTIPLE_CHOICE");
      expect(result[0].submissionType).toBe("IN_APP_INPUT");
      expect(result[0].correctAnswer).toBe("1");
    });

    it("keeps a true/false question as-is but forces in-app answering", () => {
      const result = reconcileQuestionsForType("IN_VIDEO", [
        {
          localId: "a",
          type: "TRUE_FALSE",
          submissionType: "PAPER_UPLOAD",
          correctAnswer: "false",
          score: 1,
          damagePoints: 20,
          order: 0,
        },
      ] as never);
      expect(result[0].type).toBe("TRUE_FALSE");
      expect(result[0].correctAnswer).toBe("false");
      expect(result[0].submissionType).toBe("IN_APP_INPUT");
    });
  });

  describe("buildInVideoQuizPayloads", () => {
    it("maps a multiple-choice question onto isCorrect options and XP", () => {
      const payloads = buildInVideoQuizPayloads([
        {
          localId: "a",
          questionText: "  حاصل ۲×۲؟  ",
          type: "MULTIPLE_CHOICE",
          submissionType: "IN_APP_INPUT",
          options: [
            { id: "1", text: "۳" },
            { id: "2", text: " ۴ " },
            { id: "3", text: "" },
          ],
          correctAnswer: "2",
          rubric: "ضرب پایه",
          score: 15,
          damagePoints: 20,
          order: 0,
          timestampSec: 95,
        },
      ] as never);

      expect(payloads).toEqual([
        {
          timestampSec: 95,
          question: "حاصل ۲×۲؟",
          type: "MULTIPLE_CHOICE",
          options: [
            { id: "1", text: "۳", isCorrect: false },
            { id: "2", text: "۴", isCorrect: true },
          ],
          explanation: "ضرب پایه",
          xpReward: 15,
        },
      ]);
    });

    it("builds the opt_true/opt_false pair the player already uses", () => {
      const payloads = buildInVideoQuizPayloads([
        {
          localId: "a",
          questionText: "q",
          type: "TRUE_FALSE",
          submissionType: "IN_APP_INPUT",
          correctAnswer: "false",
          rubric: "",
          score: 0,
          damagePoints: 0,
          order: 0,
        },
      ] as never);

      expect(payloads[0].type).toBe("TRUE_FALSE");
      expect(payloads[0].options).toEqual([
        { id: "opt_true", text: "درست (صحیح)", isCorrect: false },
        { id: "opt_false", text: "نادرست (غلط)", isCorrect: true },
      ]);
      expect(payloads[0].explanation).toBeNull();
      // score 0 falls back to the API's default of 10.
      expect(payloads[0].xpReward).toBe(10);
    });
  });

  describe("timestamps", () => {
    it("formats seconds as m:ss and h:mm:ss", () => {
      expect(formatTimestamp(0)).toBe("0:00");
      expect(formatTimestamp(765)).toBe("12:45");
      expect(formatTimestamp(3600)).toBe("1:00:00");
    });

    it("parses m:ss, h:mm:ss and plain seconds", () => {
      expect(parseTimestamp("12:45")).toBe(765);
      expect(parseTimestamp("1:02:03")).toBe(3723);
      expect(parseTimestamp("90")).toBe(90);
      expect(parseTimestamp("۰۷:۰۵")).toBe(425);
    });

    it("rejects unclear input", () => {
      expect(parseTimestamp("12:75")).toBeNull();
      expect(parseTimestamp("۱۲:۴۵abc")).toBeNull();
      expect(parseTimestamp("")).toBeNull();
    });
  });

  describe("computeVideoTotals", () => {
    it("counts checkpoints, sums XP and spans the timestamps", () => {
      const totals = computeVideoTotals([
        { score: 10, timestampSec: 120 },
        { score: 15, timestampSec: 30 },
      ] as never);
      expect(totals).toEqual({
        checkpointCount: 2,
        totalXp: 25,
        firstTimestampSec: 30,
        lastTimestampSec: 120,
      });
    });

    it("is empty without checkpoints", () => {
      expect(computeVideoTotals([])).toEqual({
        checkpointCount: 0,
        totalXp: 0,
        firstTimestampSec: null,
        lastTimestampSec: null,
      });
    });
  });

  describe("sortCheckpointsByTime", () => {
    it("orders checkpoints by their moment, not by when they were written", () => {
      const written = [
        { localId: "c", timestampSec: 300 },
        { localId: "a", timestampSec: 30 },
        { localId: "b", timestampSec: 120 },
      ];
      expect(sortCheckpointsByTime(written as never).map((q) => q.localId)).toEqual([
        "a",
        "b",
        "c",
      ]);
      // The bank keeps the order the author wrote in.
      expect(written.map((q) => q.localId)).toEqual(["c", "a", "b"]);
    });

    it("treats a checkpoint with no time as the start of the video", () => {
      const result = sortCheckpointsByTime([
        { localId: "later", timestampSec: 10 },
        { localId: "untimed" },
      ] as never);
      expect(result.map((q) => q.localId)).toEqual(["untimed", "later"]);
    });
  });
});
