/**
 * @jest-environment node
 */

import { GET as getMediaStream } from "@/app/api/media/[...key]/route";
import { POST as postUpload } from "@/app/api/upload/route";
import { GET as getCleanupCron } from "@/app/api/cron/cleanup/route";
import { s3Get, s3GetPresignedUploadUrl } from "@/lib/s3-storage";
import { auth } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/s3-storage", () => ({
  s3Get: jest.fn(),
  s3GetPresignedUploadUrl: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    otp: {
      deleteMany: jest.fn().mockResolvedValue({ count: 5 }),
    },
    deviceSession: {
      deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
  },
}));

describe("Media Streaming & Server Resilience [US4]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("HTTP 206 Byte-Range Media Streaming", () => {
    it("returns HTTP 206 with Content-Range for byte-range requests", async () => {
      const mockStream = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3, 4]));
          controller.close();
        },
      });

      (s3Get as jest.Mock).mockResolvedValue({
        Body: {
          transformToWebStream: () => mockStream,
        },
        ContentType: "video/mp4",
        ContentLength: 1048576,
        ContentRange: "bytes 0-1048575/5242880",
        $metadata: { httpStatusCode: 206 },
      });

      const req = new Request("http://localhost/api/media/videos/lesson1.mp4", {
        headers: {
          range: "bytes=0-1048575",
        },
      });

      const res = await getMediaStream(req as any, {
        params: Promise.resolve({ key: ["videos", "lesson1.mp4"] }),
      });

      expect(res.status).toBe(206);
      expect(res.headers.get("Content-Range")).toBe("bytes 0-1048575/5242880");
      expect(res.headers.get("Accept-Ranges")).toBe("bytes");
      expect(res.headers.get("Content-Type")).toBe("video/mp4");
    });
  });

  describe("Upload MIME Whitelisting & Sniff Protection", () => {
    it("rejects disallowed MIME types with 400 and sets nosniff", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_upload" } });

      const req = new Request("http://localhost/api/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          filename: "malicious.exe",
          contentType: "application/x-msdownload",
        }),
      });

      const res = await postUpload(req);
      expect(res.status).toBe(400);
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      const data = await res.json();
      expect(data.error).toContain("فرمت فایل مجاز نیست");
    });

    it("approves allowed image types (webp) and returns presigned data", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_upload" } });
      (s3GetPresignedUploadUrl as jest.Mock).mockResolvedValue({
        uploadUrl: "https://s3.example.com/upload-target",
        fileUrl: "https://s3.example.com/public/avatar.webp",
      });

      const req = new Request("http://localhost/api/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          filename: "avatar.webp",
          contentType: "image/webp",
          fileSize: 102400,
        }),
      });

      const res = await postUpload(req);
      expect(res.status).toBe(200);
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      const data = await res.json();
      expect(data.uploadUrl).toBeDefined();
    });
  });

  describe("Cron Fail-Closed Authorization", () => {
    const originalSecret = process.env.CRON_SECRET;

    afterEach(() => {
      process.env.CRON_SECRET = originalSecret;
    });

    it("rejects unauthorized cron requests with 401 when header is missing or invalid", async () => {
      process.env.CRON_SECRET = "super-secret-key-123";

      const reqNoAuth = new Request("http://localhost/api/cron/cleanup");
      const res1 = await getCleanupCron(reqNoAuth as any);
      expect(res1.status).toBe(401);

      const reqBadAuth = new Request("http://localhost/api/cron/cleanup", {
        headers: { authorization: "Bearer wrong-key" },
      });
      const res2 = await getCleanupCron(reqBadAuth as any);
      expect(res2.status).toBe(401);
    });

    it("fails closed (401) when CRON_SECRET is not configured in env", async () => {
      delete process.env.CRON_SECRET;

      const req = new Request("http://localhost/api/cron/cleanup", {
        headers: { authorization: "Bearer anything" },
      });
      const res = await getCleanupCron(req as any);
      expect(res.status).toBe(401);
    });

    it("allows execution when valid Bearer CRON_SECRET header is presented", async () => {
      process.env.CRON_SECRET = "super-secret-key-123";

      const req = new Request("http://localhost/api/cron/cleanup", {
        headers: { authorization: "Bearer super-secret-key-123" },
      });
      const res = await getCleanupCron(req as any);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
    });
  });
});
