/**
 * @jest-environment node
 */

import { GET as getMediaKey } from "@/app/api/v1/media/key/route";
import { GET as getMediaPlaylist } from "@/app/api/v1/media/playlist/route";
import { GET as getNotes, POST as postNote, DELETE as deleteNote } from "@/app/api/user/notes/route";
import { parseTranscript, parseTimestampToSeconds } from "@/lib/services/transcript-parser";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { redis } from "@/lib/redis";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/redis", () => ({
  redis: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue("OK"),
  },
}));

jest.mock("@/lib/v1/devices", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    mediaAsset: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
    },
    mediaKey: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    setting: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
    courseLesson: {
      findUnique: jest.fn(),
    },
    order: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    product: {
      findMany: jest.fn(),
    },
    lessonNote: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

describe("Media Streaming & Interactive Learning [US2]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (db.mediaAsset.findUnique as jest.Mock).mockImplementation(() =>
      (db.mediaAsset.findFirst as jest.Mock)()
    );
  });

  describe("AES-128 Key Delivery (/api/v1/media/key)", () => {
    it("rejects unauthenticated and non-enrolled requests with 401/403", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      (db.mediaAsset.findFirst as jest.Mock).mockResolvedValue({
        id: "asset_secret",
        lesson: {
          isFreePreview: false,
          chapter: { courseId: "course_premium" },
        },
      });

      const req = new Request("http://localhost/api/v1/media/key?assetId=asset_secret");
      const res = await getMediaKey(req as any);
      expect(res.status).toBe(401);
    });

    it("authorizes free preview lesson without enrollment", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      (db.mediaAsset.findFirst as jest.Mock).mockResolvedValue({
        id: "asset_preview",
        encryptionKey: { rawKeyHex: "0123456789abcdef0123456789abcdef" },
        lesson: {
          isFreePreview: true,
          chapter: { courseId: "course_free" },
        },
      });

      const req = new Request("http://localhost/api/v1/media/key?assetId=asset_preview");
      const res = await getMediaKey(req as any);
      expect(res.status).toBe(200);
      const buffer = await res.arrayBuffer();
      expect(buffer.byteLength).toBe(16);
    });

    it("authorizes enrolled student for protected media key", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "student_1", role: "USER" } });
      (db.mediaAsset.findFirst as jest.Mock).mockResolvedValue({
        id: "asset_owned",
        encryptionKey: { rawKeyHex: "0123456789abcdef0123456789abcdef" },
        lesson: {
          isFreePreview: false,
          chapter: { courseId: "course_paid" },
        },
      });
      // Mock enrollment check finding a success order
      (db.order.findFirst as jest.Mock).mockResolvedValue({ id: "order_success_1" });

      const req = new Request("http://localhost/api/v1/media/key?assetId=asset_owned");
      const res = await getMediaKey(req as any);
      expect(res.status).toBe(200);
      const buffer = await res.arrayBuffer();
      expect(buffer.byteLength).toBe(16);
    });
  });

  describe("Lesson Notes CRUD (/api/user/notes)", () => {
    it("returns 401 when fetching notes without session", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      const req = new Request("http://localhost/api/user/notes?lessonId=les_1");
      const res = await getNotes(req as any);
      expect(res.status).toBe(401);
    });

    it("creates a timestamped note within bounds", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_note" } });
      (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({ duration: 15 });
      (db.lessonNote.create as jest.Mock).mockResolvedValue({
        id: "note_new",
        userId: "user_note",
        courseId: "course_1",
        lessonId: "les_1",
        timestampSec: 120,
        content: "نکته تستی مهم",
      });

      const req = new Request("http://localhost/api/user/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          courseId: "course_1",
          lessonId: "les_1",
          timestampSec: 120,
          content: "نکته تستی مهم",
        }),
      });

      const res = await postNote(req as any);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.id).toBe("note_new");
    });

    it("rejects notes with timestamps exceeding lesson duration", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_note" } });
      (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({ duration: 10 }); // 600s max

      const req = new Request("http://localhost/api/user/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          courseId: "course_1",
          lessonId: "les_1",
          timestampSec: 9999, // Way beyond 600s
          content: "زمان نامعتبر",
        }),
      });

      const res = await postNote(req as any);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("فراتر از مدت زمان درس");
    });
  });

  describe("Transcript WebVTT and SRT Parser", () => {
    it("parses timing strings accurately", () => {
      expect(parseTimestampToSeconds("01:23.456")).toBe(83.456);
      expect(parseTimestampToSeconds("01:02:03,500")).toBe(3723.5);
    });

    it("parses WebVTT content with cue segments", () => {
      const vtt = `WEBVTT

1
00:00:01.000 --> 00:00:04.500
سلام به دوره آموزش هندسه

2
00:00:05.000 --> 00:00:08.200
در این جلسه قضیه فیثاغورس را اثبات می‌کنیم.`;

      const cues = parseTranscript(vtt);
      expect(cues).toHaveLength(2);
      expect(cues[0].startSecond).toBe(1);
      expect(cues[0].endSecond).toBe(4.5);
      expect(cues[0].text).toBe("سلام به دوره آموزش هندسه");
      expect(cues[1].startSecond).toBe(5);
      expect(cues[1].text).toContain("قضیه فیثاغورس");
    });
  });
});
