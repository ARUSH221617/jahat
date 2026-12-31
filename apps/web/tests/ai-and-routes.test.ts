/** @jest-environment node */

import { NextRequest } from "next/server";

jest.mock("@/lib/redis", () => ({
  redis: {
    isOpen: false,
    publish: jest.fn(),
    get: jest.fn(),
    setEx: jest.fn(),
    del: jest.fn(),
  },
}));

jest.mock("@/lib/db", () => ({
  db: {
    aIProvider: {
      findMany: jest.fn(),
    },
    modelRoutingConfig: {
      findMany: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
    },
    setting: {
      findUnique: jest.fn(),
    },
    examSubmission: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock("@/lib/ai/model-discovery", () => ({
  fetchProviderModels: jest.fn(),
}));

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/permissions", () => ({
  hasPermission: jest.fn(),
}));

jest.mock("@/lib/api", () => ({
  coreApiFetch: jest.fn(),
}));

import { sanitizeSvg } from "@/lib/ai/svg-sanitize";
import { estimateCost } from "@/lib/ai/task-router";
import { getBiomeStudioModels } from "@/lib/ai/biome-models";
import { fetchProviderModels } from "@/lib/ai/model-discovery";
import { GET as coursesGet } from "@/app/api/courses/route";
import {
  GET as roadmapGet,
  POST as roadmapPost,
} from "@/app/api/admin/courses/[id]/roadmap/route";
import { POST as gradePost } from "@/app/api/admin/exams/submissions/[id]/grade/route";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { coreApiFetch } from "@/lib/api";

describe("AI SVG sanitizer & task router", () => {
  it("sanitizeSvg strips dangerous scripts, event handlers, javascript: URIs, foreignObject/iframe and adds xmlns & viewBox", () => {
    const dirty = `
      prefix-text
      <svg width="800" height="600" onload="alert(1)">
        <script>alert("xss")</script>
        <foreignObject><div>bad</div></foreignObject>
        <iframe src="https://evil.com"></iframe>
        <a href="javascript:alert(2)" onclick="steal()">
          <rect x="0" y="0" width="100" height="100" onmouseover="bad()" />
        </a>
      </svg>
      suffix-text
    `;

    const clean = sanitizeSvg(dirty);
    expect(clean.startsWith("<svg")).toBe(true);
    expect(clean.endsWith("</svg>")).toBe(true);
    expect(clean).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(clean).toContain('viewBox="0 0 800 600"');
    expect(clean).not.toMatch(/<script/i);
    expect(clean).not.toMatch(/\son(load|click|mouseover)=/i);
    expect(clean).not.toContain("javascript:");
    expect(clean).not.toMatch(/<foreignObject/i);
    expect(clean).not.toMatch(/<iframe/i);
    expect(clean).toContain("<rect");

    expect(sanitizeSvg("<div>not an svg</div>")).toBe("");
    expect(sanitizeSvg("")).toBe("");
  });

  it("estimateCost computes known model and default pricing accurately", () => {
    expect(estimateCost("ag/gemini-3.7-flash-medium", 1_000_000, 500_000)).toBe(
      0.45
    );
    expect(estimateCost("ag/gemini-3.1-pro", 200_000, 100_000)).toBe(0.75);
    expect(estimateCost("unknown/custom-model", 1_000_000, 1_000_000)).toBe(2);
  });

  it("getBiomeStudioModels splits image vs svg models, excludes webFetch-only, dedupes provider:value, and preserves defaults", async () => {
    (db.aIProvider.findMany as jest.Mock).mockResolvedValue([
      { id: "p1", name: "9router", isActive: true },
      { id: "p2", name: "openrouter", isActive: true },
    ]);
    (db.modelRoutingConfig.findMany as jest.Mock).mockResolvedValue([
      { taskName: "image_gen", primaryModelName: "ag/gemini-3.1-flash-image" },
      { taskName: "svg_gen", primaryModelName: "ag/gemini-3.8-flash" },
    ]);

    (fetchProviderModels as jest.Mock)
      .mockResolvedValueOnce([
        {
          provider: "9router",
          value: "ag/gemini-3.1-flash-image",
          label: "Flash Image",
          capabilities: { imageOutput: true },
        },
        {
          provider: "9router",
          value: "ag/gemini-3.8-flash",
          label: "Flash",
          capabilities: { reasoning: true },
        },
        {
          provider: "9router",
          value: "ag/gemini-3.8-flash",
          label: "Flash Dup",
          capabilities: { reasoning: true },
        },
        {
          provider: "9router",
          value: "perplexity/fetch",
          label: "Web Fetch",
          capabilities: { webFetch: true },
        },
      ])
      .mockResolvedValueOnce([
        {
          provider: "openrouter",
          value: "search-only",
          label: "Search Only",
          capabilities: { webSearch: true },
        },
      ]);

    const res = await getBiomeStudioModels();

    expect(res.imageModels).toHaveLength(1);
    expect(res.imageModels[0].value).toBe("ag/gemini-3.1-flash-image");
    expect(res.svgModels).toHaveLength(1);
    expect(res.svgModels[0].value).toBe("ag/gemini-3.8-flash");
    expect(res.defaults).toEqual({
      imageGen: "ag/gemini-3.1-flash-image",
      svgGen: "ag/gemini-3.8-flash",
    });
  });
});

describe("GET /api/courses", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("maps courses and currency setting from mocked db", async () => {
    (db.course.findMany as jest.Mock).mockResolvedValue([
      {
        id: "c1",
        duration: "12 ساعت",
        grade: "grade-7",
        instructor: { name: "استاد جهت" },
        category: { name: "ریاضی" },
        product: {
          title: "ریاضی هفتم",
          slug: "math-7",
          description: "آموزش مفهومی",
          price: 500000,
          thumbnail: "/img.jpg",
          createdAt: new Date("2026-01-01T00:00:00Z"),
          updatedAt: new Date("2026-01-02T00:00:00Z"),
        },
      },
    ]);
    (db.setting.findUnique as jest.Mock).mockResolvedValue({
      key: "currency",
      value: "IRT",
    });

    const req = new NextRequest(
      "http://localhost:3000/api/courses?category=math&grade=grade-7"
    );
    const res = await coursesGet(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({
      id: "c1",
      title: "ریاضی هفتم",
      slug: "math-7",
      category: "ریاضی",
      grade: "grade-7",
      currency: "IRT",
    });
  });

  it("returns 500 when db throws", async () => {
    (db.course.findMany as jest.Mock).mockRejectedValue(new Error("DB down"));
    const req = new NextRequest("http://localhost:3000/api/courses");
    const res = await coursesGet(req);
    expect(res.status).toBe(500);
  });
});

describe("GET/POST /api/admin/courses/[id]/roadmap", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    (auth as jest.Mock).mockResolvedValue(null);
    const req = new NextRequest(
      "http://localhost:3000/api/admin/courses/c1/roadmap"
    );
    const res = await roadmapGet(req, { params: Promise.resolve({ id: "c1" }) });
    expect(res.status).toBe(401);
  });

  it("returns 403 when missing courses.access permission", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "u1", role: "WRITER" },
    });
    (hasPermission as jest.Mock).mockResolvedValue(false);

    const req = new NextRequest(
      "http://localhost:3000/api/admin/courses/c1/roadmap"
    );
    const res = await roadmapGet(req, { params: Promise.resolve({ id: "c1" }) });
    expect(res.status).toBe(403);
    expect(hasPermission).toHaveBeenCalledWith("WRITER", "courses.access");
  });

  it("proxies GET and POST to coreApiFetch when authorized", async () => {
    (auth as jest.Mock).mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });
    (hasPermission as jest.Mock).mockResolvedValue(true);
    (coreApiFetch as jest.Mock)
      .mockResolvedValueOnce({ nodes: [{ id: "n1" }] })
      .mockResolvedValueOnce({ saved: true });

    const getRes = await roadmapGet(
      new NextRequest("http://localhost:3000/api/admin/courses/c1/roadmap"),
      { params: Promise.resolve({ id: "c1" }) }
    );
    expect(getRes.status).toBe(200);
    expect(await getRes.json()).toEqual({ nodes: [{ id: "n1" }] });
    expect(coreApiFetch).toHaveBeenCalledWith("/api/v1/courses/c1/roadmap");

    const payload = { nodes: [{ id: "n1", title: "شروع" }] };
    const postRes = await roadmapPost(
      new NextRequest("http://localhost:3000/api/admin/courses/c1/roadmap", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
      { params: Promise.resolve({ id: "c1" }) }
    );
    expect(postRes.status).toBe(200);
    expect(await postRes.json()).toEqual({ saved: true });
    expect(coreApiFetch).toHaveBeenCalledWith("/api/v1/courses/c1/roadmap", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  });
});

describe("POST /api/admin/exams/submissions/[id]/grade", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    (auth as jest.Mock).mockResolvedValue(null);
    const req = new NextRequest(
      "http://localhost:3000/api/admin/exams/submissions/s1/grade",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers: [] }),
      }
    );
    const res = await gradePost(req, { params: Promise.resolve({ id: "s1" }) });
    expect(res.status).toBe(401);
  });

  it("returns 400 on invalid Zod payload", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/admin/exams/submissions/s1/grade",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-user-role": "ADMIN",
        },
        body: JSON.stringify({
          answers: [{ questionId: "q1", scoreAwarded: -5 }],
        }),
      }
    );
    const res = await gradePost(req, { params: Promise.resolve({ id: "s1" }) });
    expect(res.status).toBe(400);
  });

  it("returns 409 when submission is unsubmitted or exitPenaltyApplied", async () => {
    (db.examSubmission.findUnique as jest.Mock).mockResolvedValue({
      id: "s1",
      submittedAt: null,
      exitPenaltyApplied: false,
      exam: { questions: [] },
      answers: [],
    });

    const unsubmittedRes = await gradePost(
      new NextRequest(
        "http://localhost:3000/api/admin/exams/submissions/s1/grade",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-user-role": "ADMIN",
          },
          body: JSON.stringify({ answers: [] }),
        }
      ),
      { params: Promise.resolve({ id: "s1" }) }
    );
    expect(unsubmittedRes.status).toBe(409);

    (db.examSubmission.findUnique as jest.Mock).mockResolvedValue({
      id: "s1",
      submittedAt: new Date(),
      exitPenaltyApplied: true,
      exam: { questions: [] },
      answers: [],
    });

    const penaltyRes = await gradePost(
      new NextRequest(
        "http://localhost:3000/api/admin/exams/submissions/s1/grade",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-user-role": "ADMIN",
          },
          body: JSON.stringify({ answers: [] }),
        }
      ),
      { params: Promise.resolve({ id: "s1" }) }
    );
    expect(penaltyRes.status).toBe(409);
  });

  it("returns 200 and caps awarded score at question maxScore", async () => {
    (db.examSubmission.findUnique as jest.Mock).mockResolvedValue({
      id: "s1",
      submittedAt: new Date(),
      exitPenaltyApplied: false,
      feedback: null,
      exam: {
        passScore: 15,
        questions: [{ id: "q1", score: 20 }],
      },
      answers: [{ id: "a1", questionId: "q1", instructorNote: null }],
    });

    const tx = {
      questionAnswer: {
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn(),
      },
      examSubmission: {
        update: jest.fn().mockImplementation(async ({ data }) => ({
          id: "s1",
          ...data,
        })),
      },
    };
    (db.$transaction as jest.Mock).mockImplementation(async (fn) => fn(tx));

    const req = new NextRequest(
      "http://localhost:3000/api/admin/exams/submissions/s1/grade",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-user-role": "ADMIN",
        },
        body: JSON.stringify({
          answers: [{ questionId: "q1", scoreAwarded: 99, instructorNote: "عالی" }],
          feedback: "آفرین",
          status: "GRADED",
        }),
      }
    );

    const res = await gradePost(req, { params: Promise.resolve({ id: "s1" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(tx.questionAnswer.update).toHaveBeenCalledWith({
      where: { id: "a1" },
      data: {
        scoreAwarded: 20,
        isCorrect: true,
        instructorNote: "عالی",
      },
    });
    expect(data.submission.totalScore).toBe(20);
    expect(data.submission.isPassed).toBe(true);
    expect(data.submission.bossDefeated).toBe(true);
  });
});
