/** @jest-environment node */

import { NextRequest } from "next/server";

jest.mock("@/lib/db", () => ({
  db: {
    setting: {
      upsert: jest.fn(),
    },
    courseLesson: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/v1/devices", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/enrollment", () => ({
  checkUserCourseAccess: jest.fn(),
}));

import {
  generateAes128Key,
  signKeyGrant,
  verifyKeyGrant,
  storeMediaKey,
  buildEncryptedPlaylist,
  keyInfoFile,
  KEY_TTL_SECONDS,
} from "@/lib/v1/hls";
import {
  rewriteHlsManifestKeyUris,
  createHlsConfig,
} from "@/lib/hls-client";
import { GET as playlistGet } from "@/app/api/v1/media/playlist/route";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { checkUserCourseAccess } from "@/lib/enrollment";

describe("v1 HLS AES-128 crypto & playlist helpers", () => {
  const prevSecret = process.env.V1_MEDIA_KEY_SECRET;

  beforeAll(() => {
    process.env.V1_MEDIA_KEY_SECRET = "test-hls-secret-key-32-bytes-minimum";
  });

  afterAll(() => {
    if (prevSecret === undefined) {
      delete process.env.V1_MEDIA_KEY_SECRET;
    } else {
      process.env.V1_MEDIA_KEY_SECRET = prevSecret;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("generates a 16-byte AES-128 key", () => {
    const key = generateAes128Key();
    expect(Buffer.isBuffer(key)).toBe(true);
    expect(key.length).toBe(16);
  });

  it("signs and verifies key grant roundtrip, and rejects tampered or expired grants", () => {
    const key = generateAes128Key();
    const keyB64 = key.toString("base64url");
    const { grant, expiresAt } = signKeyGrant({
      lessonId: "lesson-101",
      keyB64,
    });

    expect(expiresAt).toBeGreaterThan(Date.now());

    const verified = verifyKeyGrant(grant);
    expect(verified).not.toBeNull();
    expect(verified?.lessonId).toBe("lesson-101");
    expect(verified?.key.equals(key)).toBe(true);

    // Tampered signature
    const parts = grant.split(".");
    const tampered = `${parts[0]}.${parts[1]}.${parts[2]}.invalid-sig`;
    expect(verifyKeyGrant(tampered)).toBeNull();

    // Expired timestamp
    const pastDate = new Date(Date.now() - (KEY_TTL_SECONDS + 60) * 1000);
    const expired = signKeyGrant({
      lessonId: "lesson-101",
      keyB64,
      now: pastDate,
    });
    expect(verifyKeyGrant(expired.grant)).toBeNull();
  });

  it("storeMediaKey upserts v1:hls:key:<lessonId> and returns a valid grant", async () => {
    (db.setting.upsert as jest.Mock).mockResolvedValue({});

    const stored = await storeMediaKey({ lessonId: "lesson-abc" });

    expect(db.setting.upsert).toHaveBeenCalledWith({
      where: { key: "v1:hls:key:lesson-abc" },
      update: { value: stored.keyB64 },
      create: { key: "v1:hls:key:lesson-abc", value: stored.keyB64 },
    });

    const verified = verifyKeyGrant(stored.grant);
    expect(verified?.lessonId).toBe("lesson-abc");
    expect(verified?.key.toString("base64url")).toBe(stored.keyB64);
  });

  it("buildEncryptedPlaylist emits valid AES-128 M3U8 and keyInfoFile formats 3 lines", () => {
    const m3u8 = buildEncryptedPlaylist({
      keyEndpoint: "/api/v1/media/keyfile?grant=g1",
      baseHlsPath: "/api/media/videos/l1/index",
      segmentCount: 2,
      targetDuration: 6,
    });

    expect(m3u8).toContain("#EXTM3U");
    expect(m3u8).toContain(
      '#EXT-X-KEY:METHOD=AES-128,URI="/api/v1/media/keyfile?grant=g1"'
    );
    expect(m3u8).toContain("/api/media/videos/l1/index0.ts");
    expect(m3u8).toContain("/api/media/videos/l1/index1.ts");
    expect(m3u8).toContain("#EXT-X-ENDLIST");

    const info = keyInfoFile({
      keyUri: "https://jahatedu.ir/api/v1/media/keyfile?grant=g1",
      keyPath: "/tmp/enc.key",
    });
    expect(info.split("\n")).toEqual([
      "https://jahatedu.ir/api/v1/media/keyfile?grant=g1",
      "/tmp/enc.key",
      "00000000000000000000000000000000",
    ]);
  });
});

describe("hls-client manifest rewriting & loader config", () => {
  it("rewrites localhost key URIs to targetOrigin while leaving non-key URIs intact", () => {
    const manifest = [
      "#EXTM3U",
      '#EXT-X-KEY:METHOD=AES-128,URI="http://localhost:3000/api/v1/media/keyfile?grant=abc"',
      '#EXT-X-KEY:METHOD=AES-128,URI="https://cdn.example.com/public.key"',
      "segment0.ts",
    ].join("\n");

    const rewritten = rewriteHlsManifestKeyUris(
      manifest,
      "https://jahatedu.ir"
    );

    expect(rewritten).toContain(
      'URI="https://jahatedu.ir/api/v1/media/keyfile?grant=abc"'
    );
    expect(rewritten).toContain('URI="https://cdn.example.com/public.key"');
  });

  it("createHlsConfig configures xhrSetup with withCredentials=true for key endpoints", () => {
    const fakeHls = {
      DefaultConfig: {
        loader: class FakeBaseLoader {},
      },
    } as any;

    const userXhrSetup = jest.fn();
    const config = createHlsConfig(fakeHls, { xhrSetup: userXhrSetup });

    const fakeXhr = { withCredentials: false } as XMLHttpRequest;
    const keyUrl = "https://jahatedu.ir/api/v1/media/keyfile?grant=xyz";
    config.xhrSetup(fakeXhr, keyUrl);

    expect(fakeXhr.withCredentials).toBe(true);
    expect(userXhrSetup).toHaveBeenCalledWith(fakeXhr, keyUrl);

    const segXhr = { withCredentials: false } as XMLHttpRequest;
    config.xhrSetup(segXhr, "https://cdn.jahatedu.ir/videos/index0.ts");
    expect(segXhr.withCredentials).toBe(false);
  });
});

describe("GET /api/v1/media/playlist", () => {
  const prevSecret = process.env.V1_MEDIA_KEY_SECRET;

  beforeAll(() => {
    process.env.V1_MEDIA_KEY_SECRET = "test-hls-secret-key-32-bytes-minimum";
  });

  afterAll(() => {
    if (prevSecret === undefined) {
      delete process.env.V1_MEDIA_KEY_SECRET;
    } else {
      process.env.V1_MEDIA_KEY_SECRET = prevSecret;
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 400 when lesson param is missing", async () => {
    const req = new NextRequest("http://localhost:3000/api/v1/media/playlist");
    const res = await playlistGet(req);
    expect(res.status).toBe(400);
  });

  it("returns 404 when lesson does not exist", async () => {
    (db.courseLesson.findUnique as jest.Mock).mockResolvedValue(null);
    const req = new NextRequest(
      "http://localhost:3000/api/v1/media/playlist?lesson=missing-id"
    );
    const res = await playlistGet(req);
    expect(res.status).toBe(404);
  });

  it("returns 401 when unauthenticated on a paid lesson", async () => {
    (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({
      id: "lesson-paid",
      isFreePreview: false,
      chapter: { courseId: "course-1" },
    });
    (auth as jest.Mock).mockResolvedValue(null);

    const req = new NextRequest(
      "http://localhost:3000/api/v1/media/playlist?lesson=lesson-paid"
    );
    const res = await playlistGet(req);
    expect(res.status).toBe(401);
  });

  it("returns 403 when authenticated user is not enrolled in the course", async () => {
    (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({
      id: "lesson-paid",
      isFreePreview: false,
      chapter: { courseId: "course-1" },
    });
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "student-1", role: "USER" },
    });
    (checkUserCourseAccess as jest.Mock).mockResolvedValue(false);

    const req = new NextRequest(
      "http://localhost:3000/api/v1/media/playlist?lesson=lesson-paid"
    );
    const res = await playlistGet(req);
    expect(res.status).toBe(403);
    expect(checkUserCourseAccess).toHaveBeenCalledWith(
      "student-1",
      "course-1",
      false
    );
  });

  it("returns 200 application/vnd.apple.mpegurl with signed keyfile URI for free preview or enrolled user", async () => {
    (db.setting.upsert as jest.Mock).mockResolvedValue({});
    (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({
      id: "lesson-free",
      isFreePreview: true,
      chapter: { courseId: "course-1" },
    });

    const freeReq = new NextRequest(
      "http://localhost:3000/api/v1/media/playlist?lesson=lesson-free"
    );
    const freeRes = await playlistGet(freeReq);
    const freeBody = await freeRes.text();

    expect(freeRes.status).toBe(200);
    expect(freeRes.headers.get("content-type")).toBe(
      "application/vnd.apple.mpegurl"
    );
    expect(freeBody).toContain("#EXTM3U");
    expect(freeBody).toContain(
      "http://localhost:3000/api/v1/media/keyfile?grant="
    );

    // Enrolled user on paid lesson
    (db.courseLesson.findUnique as jest.Mock).mockResolvedValue({
      id: "lesson-paid",
      isFreePreview: false,
      chapter: { courseId: "course-1" },
    });
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "student-1", role: "USER" },
    });
    (checkUserCourseAccess as jest.Mock).mockResolvedValue(true);

    const paidReq = new NextRequest(
      "http://localhost:3000/api/v1/media/playlist?lesson=lesson-paid"
    );
    const paidRes = await playlistGet(paidReq);
    const paidBody = await paidRes.text();

    expect(paidRes.status).toBe(200);
    expect(paidBody).toContain("/api/v1/media/keyfile?grant=");
    expect(paidBody).toContain("/api/media/videos/lesson-paid/index0.ts");
  });
});
