import { db } from "@/lib/db";
import {
  ingestFlowSourceAction,
  sendFlowAgentMessageAction,
  insertFlowToAutoBlogAction,
} from "@/app/(admin)/admin/planner/new/flow/actions";
import { FlowPostNode, FlowSource } from "@/app/(admin)/admin/planner/new/flow/types";

// Mock dependencies
jest.mock("@/lib/auth", () => ({
  auth: jest.fn().mockResolvedValue({
    user: { id: "admin-1", role: "ADMIN" },
  }),
}));

jest.mock("@/lib/permissions", () => ({
  hasPermission: jest.fn().mockResolvedValue(true),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/ai/task-router", () => ({
  runBlogTaskWithMetrics: jest.fn().mockImplementation(async ({ prompt, systemPrompt }) => {
    if (systemPrompt && systemPrompt.includes("ASK Mode")) {
      return {
        content: JSON.stringify({
          message: "تحلیل جریان: مقالات بر اساس اولویت سئو چیده شده‌اند.",
          operations: [],
        }),
        model: "gemini-flash",
        inputTokens: 100,
        outputTokens: 50,
        cost: 0.0001,
      };
    }

    if (systemPrompt && systemPrompt.includes("MINIMAL Mode")) {
      return {
        content: JSON.stringify({
          message: "۳ مقاله با موفقیت ایجاد شد.",
          operations: [
            {
              type: "create_nodes",
              nodes: [
                {
                  id: "node_1",
                  title: "آموزش گام اول",
                  topic: "مفاهیم مقدماتی",
                  primaryKeyword: "شروع سئو",
                  secondaryKeywords: ["مبانی"],
                  order: 1,
                  prevNodeId: null,
                  nextNodeId: "node_2",
                  relatedNodeIds: [],
                  siteContentLinks: [],
                },
              ],
            },
          ],
        }),
        model: "deepseek-flash",
        inputTokens: 80,
        outputTokens: 40,
        cost: 0.00008,
      };
    }

    // Default AGENT mode
    return {
      content: JSON.stringify({
        message: "بر اساس تحلیل دقیق منابع، زنجیره ۳ مرحله‌ای طراحی شد تا حداکثر نرخ تعامل کاربر حاصل شود.",
        operations: [
          {
            type: "create_nodes",
            nodes: [
              {
                id: "node_1",
                title: "مقدمه بر هوش مصنوعی",
                topic: "مبانی و تعاریف پایه",
                primaryKeyword: "هوش مصنوعی چیست",
                secondaryKeywords: ["یادگیری ماشین"],
                order: 1,
                prevNodeId: null,
                nextNodeId: "node_2",
                relatedNodeIds: [],
                siteContentLinks: [
                  {
                    type: "course",
                    id: "c_1",
                    title: "دوره جامع AI",
                    slug: "ai-mastery",
                    anchorSuggestion: "دوره جامع هوش مصنوعی",
                  },
                ],
              },
            ],
          },
        ],
      }),
      model: "gemini-pro",
      inputTokens: 150,
      outputTokens: 120,
      cost: 0.0005,
    };
  }),
}));

jest.mock("@/lib/ai/blog/orchestrator/run-manager", () => ({
  createGenerationRun: jest.fn().mockResolvedValue({ id: "run-flow-123" }),
}));

jest.mock("@/lib/planner", () => ({
  publishScheduledPost: jest.fn().mockResolvedValue({ status: "GENERATING" }),
}));

jest.mock("@/lib/db", () => ({
  db: {
    scheduledPost: {
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({ id: `sp_${Date.now()}_${Math.random()}`, ...data })
      ),
    },
    post: {
      findMany: jest.fn().mockResolvedValue([
        { id: "post_1", title: "مقاله قبلی وبلاگ", slug: "old-post", metaTitle: "عنوان", excerpt: "توضیح" },
      ]),
    },
    course: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: "course_1",
          product: { id: "p_1", title: "دوره نکست جی اس", slug: "nextjs", description: "آموزش فول‌استک" },
        },
      ]),
    },
  },
}));

describe("Content Flow Generator Suite", () => {
  describe("Source Ingestion", () => {
    it("ingests raw text source and splits into knowledge chunks", async () => {
      const res = await ingestFlowSourceAction({
        sourceName: "سرفصل‌های آزمایشی",
        sourceType: "text",
        rawText: "این یک متن آزمایشی جامع برای سنجش قطعه‌بندی برداری است. شامل سرفصل ۱ و ۲.",
      });

      expect(res.success).toBe(true);
      expect(res.source).toBeDefined();
      expect(res.source?.chunkCount).toBeGreaterThanOrEqual(1);
      expect(res.source?.name).toBe("سرفصل‌های آزمایشی");
    });
  });

  describe("Agent Mode Enforcement", () => {
    const mockSources: FlowSource[] = [
      {
        id: "src_1",
        name: "منبع آزمایشی",
        type: "text",
        extractedText: "مفاهیم پایه برنامه‌نویسی و وب مدرن",
        chunkCount: 1,
        status: "ready",
        createdAt: new Date().toISOString(),
      },
    ];

    it("enforces read-only behavior in ASK mode and returns empty operations", async () => {
      const res = await sendFlowAgentMessageAction({
        message: "آیا این مقالات سرفصل‌های منبع را پوشش می‌دهند؟",
        mode: "ASK",
        currentNodes: [],
        sources: mockSources,
      });

      expect(res.mode).toBe("ASK");
      expect(res.operations).toEqual([]);
      expect(res.message).toContain("تحلیل جریان");
    });

    it("executes operations directly with succinct output in MINIMAL mode", async () => {
      const res = await sendFlowAgentMessageAction({
        message: "۳ مقاله بساز",
        mode: "MINIMAL",
        currentNodes: [],
        sources: mockSources,
      });

      expect(res.mode).toBe("MINIMAL");
      expect(res.operations.length).toBeGreaterThan(0);
      expect(res.operations[0].type).toBe("create_nodes");
    });

    it("executes operations with rich strategic reasoning in AGENT mode", async () => {
      const res = await sendFlowAgentMessageAction({
        message: "زنجیره کامل مقالات را تولید کن و به دوره‌ها لینک بده",
        mode: "AGENT",
        currentNodes: [],
        sources: mockSources,
      });

      expect(res.mode).toBe("AGENT");
      expect(res.operations.length).toBeGreaterThan(0);
      expect(res.message).toContain("تحلیل دقیق منابع");
      expect(res.operations[0].nodes?.[0].siteContentLinks.length).toBeGreaterThan(0);
    });

    it("attaches selected node context to agent prompt when focusedNodeId is provided", async () => {
      const existingNode: FlowPostNode = {
        id: "node_selected_1",
        title: "مقاله انتخاب شده",
        topic: "موضوع مقاله انتخابی",
        primaryKeyword: "کلیدواژه انتخابی",
        secondaryKeywords: ["LSI"],
        order: 1,
        prevNodeId: null,
        nextNodeId: null,
        relatedNodeIds: [],
        siteContentLinks: [],
        status: "draft",
      };

      const res = await sendFlowAgentMessageAction({
        message: "سرفصل‌هاش رو بازنویسی کن",
        mode: "AGENT",
        currentNodes: [existingNode],
        sources: mockSources,
        focusedNodeId: "node_selected_1",
      });

      expect(res.mode).toBe("AGENT");
      expect(res.operations).toBeDefined();
    });
  });

  describe("Auto Blog System Integration", () => {
    it("converts flow nodes into ScheduledPost records and launches first run immediately", async () => {
      const sampleNodes: FlowPostNode[] = [
        {
          id: "node_1",
          title: "قسمت اول: نقشه راه",
          topic: "مفاهیم ورود به بازار",
          primaryKeyword: "شروع فرانت اند",
          secondaryKeywords: ["کدنویسی"],
          order: 1,
          prevNodeId: null,
          nextNodeId: "node_2",
          relatedNodeIds: [],
          siteContentLinks: [
            {
              type: "course",
              id: "c_1",
              title: "دوره فرانت اند",
              slug: "frontend-course",
              anchorSuggestion: "دوره آموزش فرانت اند",
            },
          ],
          status: "draft",
        },
        {
          id: "node_2",
          title: "قسمت دوم: آموزش جاوااسکریپت",
          topic: "اصول زبان جاوااسکریپت",
          primaryKeyword: "یادگیری جاوا اسکریپت",
          secondaryKeywords: ["ES6"],
          order: 2,
          prevNodeId: "node_1",
          nextNodeId: null,
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
      ];

      const res = await insertFlowToAutoBlogAction({
        flowNodes: sampleNodes,
        options: {
          startDate: new Date().toISOString(),
          scheduleTime: "10:00",
          intervalDays: 2,
          startImmediately: true,
          enableSearch: true,
          humanTouchReview: true,
          customDirectives: "کدهای تست همراه مقاله باشند",
        },
      });

      expect(res.success).toBe(true);
      expect(res.createdCount).toBe(2);
      expect(res.firstRunId).toBe("run-flow-123");
      expect(db.scheduledPost.create).toHaveBeenCalledTimes(2);

      // Verify sequence prompts contain proper prev/next references
      const firstPostCall = (db.scheduledPost.create as jest.Mock).mock.calls[0][0];
      expect(firstPostCall.data.customPrompt).toContain("مقاله بعدی زنجیره");
      expect(firstPostCall.data.customPrompt).toContain("قسمت دوم: آموزش جاوااسکریپت");

      const secondPostCall = (db.scheduledPost.create as jest.Mock).mock.calls[1][0];
      expect(secondPostCall.data.customPrompt).toContain("مقاله قبلی");
      expect(secondPostCall.data.customPrompt).toContain("قسمت اول: نقشه راه");
    });

    it("handles 1-to-1 and multi-node closed loop with loop hook directives", async () => {
      // 1-to-1 loop (2 nodes connected to each other in a circle)
      const loopNodes: FlowPostNode[] = [
        {
          id: "node_A",
          title: "مقاله الف: مبانی هوش مصنوعی",
          topic: "تعاریف پایه",
          primaryKeyword: "هوش مصنوعی",
          secondaryKeywords: [],
          order: 1,
          prevNodeId: "node_B", // Closed loop back from B
          nextNodeId: "node_B",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "node_B",
          title: "مقاله ب: یادگیری عمیق و کاربردها",
          topic: "تکنیک‌های عمیق",
          primaryKeyword: "یادگیری عمیق",
          secondaryKeywords: [],
          order: 2,
          prevNodeId: "node_A",
          nextNodeId: "node_A", // Loop back to A
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
      ];

      const res = await insertFlowToAutoBlogAction({
        flowNodes: loopNodes,
        options: {
          startDate: new Date().toISOString(),
          scheduleTime: "09:00",
          intervalDays: 1,
          startImmediately: false,
          enableSearch: true,
          humanTouchReview: true,
        },
      });

      expect(res.success).toBe(true);
      expect(res.createdCount).toBe(2);

      const calls = (db.scheduledPost.create as jest.Mock).mock.calls;
      const postBCall = calls[calls.length - 1][0];
      expect(postBCall.data.customPrompt).toContain("تکمیل چرخه محتوا (Loop Hook)");
      expect(postBCall.data.customPrompt).toContain("مقاله الف: مبانی هوش مصنوعی");
    });
  });

  describe("Export and Import Serialization", () => {
    it("successfully validates and structures flow JSON export payload", () => {
      const sampleNodes: FlowPostNode[] = [
        {
          id: "node_1",
          title: "مقاله ۱",
          topic: "موضوع ۱",
          primaryKeyword: "کلیدواژه ۱",
          secondaryKeywords: ["LSI 1"],
          order: 1,
          x: 100,
          y: 200,
          prevNodeId: null,
          nextNodeId: "node_2",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
      ];

      const exportPayload = {
        version: "1.0",
        exportedAt: new Date().toISOString(),
        flowName: "Content Flow Export",
        nodes: sampleNodes,
        sources: [],
      };

      const serialized = JSON.stringify(exportPayload);
      const parsed = JSON.parse(serialized);

      expect(parsed.version).toBe("1.0");
      expect(Array.isArray(parsed.nodes)).toBe(true);
      expect(parsed.nodes[0].title).toBe("مقاله ۱");
      expect(parsed.nodes[0].x).toBe(100);
      expect(parsed.nodes[0].y).toBe(200);
    });
  });

  describe("MCP Server Content Flow Tools", () => {
    it("creates a closed content loop via MCP tool", async () => {
      const { MCP_ADMIN_TOOLS } = await import("@/lib/mcp/server-tools");
      const loopTool = MCP_ADMIN_TOOLS.find((t) => t.name === "create_content_flow_loop");
      expect(loopTool).toBeDefined();

      const result = await loopTool!.handler(
        { topicFocus: "معماری مایکروسرویس", count: 3 },
        { agentUser: { id: "agent-1", role: "AGENT" } }
      );

      expect(result.success).toBe(true);
      expect(result.nodesCount).toBe(3);
      expect(result.nodes[0].nextNodeId).toBe(result.nodes[1].id);
      expect(result.nodes[2].nextNodeId).toBe(result.nodes[0].id); // Closed loop
    });
  });

  describe("Main Agent Planner Tools", () => {
    it("executes createContentFlowLoop tool for main chat agent", async () => {
      const { createContentFlowLoop } = await import("@/lib/ai/tools/admin/planner");
      expect(createContentFlowLoop).toBeDefined();

      const result = await (createContentFlowLoop as any).execute(
        { topicFocus: "توسعه فول‌استک با Next.js", count: 4 },
        { messages: [] }
      );

      expect(result.success).toBe(true);
      expect(result.count).toBe(4);
      expect(result.nodes[3].nextNodeId).toBe(result.nodes[0].id); // Closed loop
    });
  });

  describe("Content Flow Sequence View (Non-Board Mode) Topology", () => {
    it("preserves closed content loop wrap-around upon sequential node reordering", () => {
      const nodes: FlowPostNode[] = [
        {
          id: "node_1",
          title: "مقاله ۱",
          topic: "موضوع",
          primaryKeyword: "کلمه ۱",
          secondaryKeywords: [],
          order: 1,
          prevNodeId: "node_3",
          nextNodeId: "node_2",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "node_2",
          title: "مقاله ۲",
          topic: "موضوع",
          primaryKeyword: "کلمه ۲",
          secondaryKeywords: [],
          order: 2,
          prevNodeId: "node_1",
          nextNodeId: "node_3",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "node_3",
          title: "مقاله ۳",
          topic: "موضوع",
          primaryKeyword: "کلمه ۳",
          secondaryKeywords: [],
          order: 3,
          prevNodeId: "node_2",
          nextNodeId: "node_1",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
      ];

      // Simulate reorder: move node_3 from index 2 to index 1 (between 1 and 2)
      const copy = [...nodes];
      const [moved] = copy.splice(2, 1);
      copy.splice(1, 0, moved);

      const N = copy.length;
      const reordered = copy.map((n, idx) => ({
        ...n,
        order: idx + 1,
        prevNodeId: N > 1 ? copy[(idx - 1 + N) % N].id : null,
        nextNodeId: N > 1 ? copy[(idx + 1) % N].id : null,
      }));

      expect(reordered[0].id).toBe("node_1");
      expect(reordered[1].id).toBe("node_3");
      expect(reordered[2].id).toBe("node_2");

      // Verify closed loop connections
      expect(reordered[0].prevNodeId).toBe("node_2");
      expect(reordered[0].nextNodeId).toBe("node_3");
      expect(reordered[1].prevNodeId).toBe("node_1");
      expect(reordered[1].nextNodeId).toBe("node_2");
      expect(reordered[2].prevNodeId).toBe("node_3");
      expect(reordered[2].nextNodeId).toBe("node_1"); // Loop back to start
    });

    it("inserts a new node immediately after target and retains closed loop structure", () => {
      const nodes: FlowPostNode[] = [
        {
          id: "node_1",
          title: "مقاله اول",
          topic: "موضوع",
          primaryKeyword: "کلمه اول",
          secondaryKeywords: [],
          order: 1,
          prevNodeId: "node_2",
          nextNodeId: "node_2",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
        {
          id: "node_2",
          title: "مقاله دوم",
          topic: "موضوع",
          primaryKeyword: "کلمه دوم",
          secondaryKeywords: [],
          order: 2,
          prevNodeId: "node_1",
          nextNodeId: "node_1",
          relatedNodeIds: [],
          siteContentLinks: [],
          status: "draft",
        },
      ];

      const newNode: FlowPostNode = {
        id: "node_1_5",
        title: "مقاله بین اول و دوم",
        topic: "موضوع",
        primaryKeyword: "کلمه جدید",
        secondaryKeywords: [],
        order: 2,
        prevNodeId: "node_1",
        nextNodeId: "node_2",
        relatedNodeIds: [],
        siteContentLinks: [],
        status: "draft",
      };

      const copy = [...nodes];
      copy.splice(1, 0, newNode);
      const N = copy.length;
      const updated = copy.map((n, idx) => ({
        ...n,
        order: idx + 1,
        prevNodeId: N > 1 ? copy[(idx - 1 + N) % N].id : null,
        nextNodeId: N > 1 ? copy[(idx + 1) % N].id : null,
      }));

      expect(updated.length).toBe(3);
      expect(updated[0].nextNodeId).toBe("node_1_5");
      expect(updated[1].nextNodeId).toBe("node_2");
      expect(updated[2].nextNodeId).toBe("node_1"); // Closed loop preserved
    });
  });
});
