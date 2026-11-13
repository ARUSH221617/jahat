import { geolocation } from "@vercel/functions";
import {
  convertToModelMessages,
  createUIMessageStream,
  JsonToSseTransformStream,
  smoothStream,
  stepCountIs,
  streamText,
} from "ai";
import { after } from "next/server";
import {
  createResumableStreamContext,
  type ResumableStreamContext,
} from "resumable-stream";
import type { ModelCatalog } from "tokenlens/core";
import { fetchModels } from "tokenlens/fetch";
import { getUsage } from "tokenlens/helpers";
import { auth } from "@/lib/auth";
import type { UserType } from "@/lib/ai/entitlements";
import { type RequestHints, systemPrompt } from "@/lib/ai/prompts";
import { getMyProvider } from "@/lib/ai/providers";
import { checkOpenRouterLimits } from "@/lib/ai/openrouter";
import { createDocument } from "@/lib/ai/tools/create-document";
import { getWeather } from "@/lib/ai/tools/get-weather";
import { requestSuggestions } from "@/lib/ai/tools/request-suggestions";
import { updateDocument } from "@/lib/ai/tools/update-document";
import { generateSvg } from "@/lib/ai/tools/generate-svg";
import { generateChart } from "@/lib/ai/tools/generate-chart";
import * as userTools from "@/lib/ai/tools/admin/users";
import * as courseTools from "@/lib/ai/tools/admin/courses";
import * as contentTools from "@/lib/ai/tools/admin/content";
import * as settingsTools from "@/lib/ai/tools/admin/settings";
import * as plannerTools from "@/lib/ai/tools/admin/planner";
import * as operationTools from "@/lib/ai/tools/admin/operations";
import * as storeMgmtTools from "@/lib/ai/tools/admin/store-mgmt";
import * as backupTools from "@/lib/ai/tools/admin/backups";
import { getMcpAiTools } from "@/lib/ai/mcp/ai-sdk-adapter";
import { isProductionEnvironment } from "@/lib/constants";
import {
  createStreamId,
  deleteChatById,
  getChatById,
  getMessageCountByUserId,
  getMessagesByChatId,
  saveChat,
  saveMessages,
  updateChatLastContextById,
} from "@/lib/db/queries";
import type { Message } from "@prisma/client";
import { ChatSDKError } from "@/lib/errors";
import type { AppUsage } from "@/lib/usage";
import { convertToUIMessages, generateUUID } from "@/lib/utils";
import { generateTitleFromUserMessage } from "../../chat/actions";
import { type PostRequestBody, postRequestBodySchema } from "./schema";

export const maxDuration = 60;

let globalStreamContext: ResumableStreamContext | null = null;

let cachedCatalog: ModelCatalog | undefined;
let cachedCatalogTime = 0;
const CATALOG_CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

async function getTokenlensCatalog(): Promise<ModelCatalog | undefined> {
  const now = Date.now();
  if (cachedCatalog && now - cachedCatalogTime < CATALOG_CACHE_DURATION) {
    return cachedCatalog;
  }

  try {
    const catalog = await fetchModels();
    cachedCatalog = catalog;
    cachedCatalogTime = now;
    return catalog;
  } catch (err) {
    console.warn("TokenLens: catalog fetch failed, using default catalog", err);
    if (cachedCatalog) return cachedCatalog;
    return;
  }
}

export function getStreamContext() {
  if (!globalStreamContext) {
    try {
      globalStreamContext = createResumableStreamContext({
        waitUntil: after,
      });
    } catch (error: any) {
      if (error.message.includes("REDIS_URL")) {
        console.log(
          " > Resumable streams are disabled due to missing REDIS_URL",
        );
      } else {
        console.error(error);
      }
    }
  }

  return globalStreamContext;
}

export async function POST(request: Request) {
  let requestBody: PostRequestBody;

  try {
    const json = await request.json();
    requestBody = postRequestBodySchema.parse(json);
  } catch (err: any) {
    console.error("POST /api/chat validation failed:", err?.errors || err);
    return new ChatSDKError("bad_request:api").toResponse();
  }

  try {
    const {
      id,
      message,
      selectedChatModel,
      selectedVisibilityType,
    }: any = requestBody;

    const session = await auth();

    if (!session?.user?.id) {
      return new ChatSDKError("unauthorized:chat").toResponse();
    }

    const userType: UserType = "regular"; // Since we only support authenticated users via root auth now

    await checkOpenRouterLimits();

    const chat = await getChatById({ id });
    let messagesFromDb: Message[] = [];

    if (chat) {
      if (chat.userId !== session.user.id) {
        return new ChatSDKError("forbidden:chat").toResponse();
      }
      // Only fetch messages if chat already exists
      messagesFromDb = await getMessagesByChatId({ id });
    } else {
      const title = await generateTitleFromUserMessage({
        message,
      });

      await saveChat({
        id,
        userId: session.user.id,
        title,
        visibility: selectedVisibilityType,
      });
      // New chat - no need to fetch messages, it's empty
    }

    const uiMessages = [...convertToUIMessages(messagesFromDb), message];

    const { longitude, latitude, city, country } = geolocation(request);

    const requestHints: RequestHints = {
      longitude,
      latitude,
      city,
      country,
    };

    await saveMessages({
      messages: [
        {
          chatId: id,
          id: message.id,
          role: "user",
          parts: message.parts,
          attachments: [],
          createdAt: new Date(),
        },
      ],
    });

    const streamId = generateUUID();
    await createStreamId({ streamId, chatId: id });

    let finalMergedUsage: AppUsage | undefined;

    const stream = createUIMessageStream({
      execute: async ({ writer: dataStream }) => {
        const provider = await getMyProvider(selectedChatModel);
        let model: any;
        try {
          model = provider.languageModel(selectedChatModel);
        } catch {
          model = provider.languageModel("agent");
        }

        const resolvedModelId = model.modelId;

        const modelMessages = convertToModelMessages(uiMessages);
        const system = systemPrompt({ selectedChatModel, requestHints });

        const isAdmin = session.user.role?.toLowerCase() === "admin";

        const tools = {
          getWeather,
          createDocument: createDocument({ session, dataStream }),
          updateDocument: updateDocument({ session, dataStream }),
          requestSuggestions: requestSuggestions({
            session,
            dataStream,
          }),
          generateSvg,
          generateChart,
          // Admin Tools (v2 Platform)
          // Users
          createUser: userTools.createUser,
          updateUser: userTools.updateUser,
          readUsers: userTools.readUsers,
          // Courses & Lessons
          createCourse: courseTools.createCourse,
          updateCourse: courseTools.updateCourse,
          readCourses: courseTools.readCourses,
          // Content & Blog
          createPost: contentTools.createPost,
          updatePost: contentTools.updatePost,
          readPosts: contentTools.readPosts,
          createTestimonial: contentTools.createTestimonial,
          readTestimonials: contentTools.readTestimonials,
          readContacts: contentTools.readContacts,
          // Settings
          readSettings: settingsTools.readSettings,
          updateSetting: settingsTools.updateSetting,
          // Autonomous Planner & AI Runs (v2)
          readScheduledPosts: plannerTools.readScheduledPosts,
          createScheduledPlan: plannerTools.createScheduledPlan,
          triggerScheduledPost: plannerTools.triggerScheduledPost,
          readGenerationRuns: plannerTools.readGenerationRuns,
          readPostActions: plannerTools.readPostActions,
          createContentFlowLoop: plannerTools.createContentFlowLoop,
          insertContentFlowToAutoBlog: plannerTools.insertContentFlowToAutoBlog,
          // Store Operations & Assets (v2)
          readBooks: operationTools.readBooks,
          readPodcasts: operationTools.readPodcasts,
          readOrders: operationTools.readOrders,
          readCoupons: operationTools.readCoupons,
          readComments: operationTools.readComments,
          readMediaAssets: operationTools.readMediaAssets,
          readNotifications: operationTools.readNotifications,
          // Store Management & Creation Actions (v2)
          createBook: storeMgmtTools.createBook,
          updateBook: storeMgmtTools.updateBook,
          createPodcast: storeMgmtTools.createPodcast,
          createCoupon: storeMgmtTools.createCoupon,
          createNotification: storeMgmtTools.createNotification,
          moderateComment: storeMgmtTools.moderateComment,
          createCategory: storeMgmtTools.createCategory,
          createGrade: storeMgmtTools.createGrade,
          readBrandMemories: storeMgmtTools.readBrandMemories,
          createBrandMemory: storeMgmtTools.createBrandMemory,
          // Enterprise Backup & Disaster Recovery (DR)
          readBackupTelemetry: backupTools.readBackupTelemetry,
          readBackups: backupTools.readBackups,
          readBackupTables: backupTools.readBackupTables,
          triggerBackup: backupTools.triggerBackup,
          runCustomBackupCheck: backupTools.runCustomBackupCheck,
          runDrDrill: backupTools.runDrDrill,
        };

        // Load Dynamic MCP tools from enabled MCP servers
        const mcpTools = await getMcpAiTools();
        const allTools = { ...tools, ...mcpTools };

        const activeTools: string[] = [
          "getWeather",
          "createDocument",
          "updateDocument",
          "requestSuggestions",
          "generateSvg",
          "generateChart",
          ...Object.keys(mcpTools),
        ];

        if (isAdmin) {
          activeTools.push(
            // Users
            "createUser",
            "updateUser",
            "readUsers",
            // Courses
            "createCourse",
            "updateCourse",
            "readCourses",
            // Content
            "createPost",
            "updatePost",
            "readPosts",
            "createTestimonial",
            "readTestimonials",
            "readContacts",
            // Settings
            "readSettings",
            "updateSetting",
            // Autonomous Planner & AI Runs (v2)
            "readScheduledPosts",
            "createScheduledPlan",
            "triggerScheduledPost",
            "readGenerationRuns",
            "readPostActions",
            "createContentFlowLoop",
            "insertContentFlowToAutoBlog",
            // Store Operations & Assets (v2)
            "readBooks",
            "readPodcasts",
            "readOrders",
            "readCoupons",
            "readComments",
            "readMediaAssets",
            "readNotifications",
            // Store Management & Creation Actions (v2)
            "createBook",
            "updateBook",
            "createPodcast",
            "createCoupon",
            "createNotification",
            "moderateComment",
            "createCategory",
            "createGrade",
            "readBrandMemories",
            "createBrandMemory",
            // Enterprise Backup & Disaster Recovery
            "readBackupTelemetry",
            "readBackups",
            "readBackupTables",
            "triggerBackup",
            "runCustomBackupCheck",
            "runDrDrill",
          );
        }

        const result = streamText({
          model: model,
          system: system || undefined,
          messages: modelMessages,
          stopWhen: stepCountIs(5),
          experimental_activeTools:
            selectedChatModel === "reasoning" ? [] : (activeTools as any),
          experimental_transform: smoothStream({ chunking: "word" }),
          tools: allTools as any,
          experimental_telemetry: {
            isEnabled: isProductionEnvironment,
            functionId: "stream-text",
          },
          onFinish: async ({ usage }) => {
            try {
              const providers = await getTokenlensCatalog();
              const modelId = resolvedModelId;
              if (!modelId) {
                finalMergedUsage = usage;
                dataStream.write({
                  type: "data-usage",
                  data: finalMergedUsage,
                });
                return;
              }

              if (!providers) {
                finalMergedUsage = usage;
                dataStream.write({
                  type: "data-usage",
                  data: finalMergedUsage,
                });
                return;
              }

              const summary = getUsage({ modelId, usage, providers });
              finalMergedUsage = { ...usage, ...summary, modelId } as AppUsage;
              dataStream.write({ type: "data-usage", data: finalMergedUsage });
            } catch (err) {
              console.warn("TokenLens enrichment failed", err);
              finalMergedUsage = usage;
              dataStream.write({ type: "data-usage", data: finalMergedUsage });
            }
          },
        });

        result.consumeStream();

        dataStream.merge(
          result.toUIMessageStream({
            sendReasoning: true,
          }),
        );
      },
      generateId: generateUUID,
      onFinish: async ({ messages }) => {
        const validMessages = messages.filter((m) => {
          if (m.role !== "assistant") return true;
          return (
            Array.isArray(m.parts) &&
            m.parts.some((p: any) => {
              if (p.type === "text" && p.text?.trim()) return true;
              if (p.type === "reasoning" && p.text?.trim()) return true;
              if (
                typeof p.type === "string" &&
                (p.type.startsWith("tool-") || p.type.startsWith("dynamic-tool"))
              ) {
                return true;
              }
              return false;
            })
          );
        });

        if (validMessages.length > 0) {
          await saveMessages({
            messages: validMessages.map((currentMessage) => ({
              id: currentMessage.id,
              role: currentMessage.role,
              parts: currentMessage.parts,
              createdAt: new Date(),
              attachments: [],
              chatId: id,
            })),
          });
        }

        if (finalMergedUsage) {
          try {
            await updateChatLastContextById({
              chatId: id,
              context: finalMergedUsage,
            });
          } catch (err) {
            console.warn("Unable to persist last usage for chat", id, err);
          }
        }
      },
      onError: (err) => {
        console.error("Stream execute error in POST /api/chat:", err);
        return "Oops, an error occurred!";
      },
    });

    return new Response(stream.pipeThrough(new JsonToSseTransformStream()));
  } catch (error) {
    const vercelId = request.headers.get("x-vercel-id");

    if (error instanceof ChatSDKError) {
      return error.toResponse();
    }

    // Check for Vercel AI Gateway credit card error
    if (
      error instanceof Error &&
      error.message?.includes(
        "AI Gateway requires a valid credit card on file to service requests",
      )
    ) {
      return new ChatSDKError("bad_request:activate_gateway").toResponse();
    }

    console.error("Unhandled error in chat API:", error, { vercelId });
    return new ChatSDKError("offline:chat").toResponse();
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");

  if (!id) {
    return new ChatSDKError("bad_request:api").toResponse();
  }

  const session = await auth();

  if (!session?.user) {
    return new ChatSDKError("unauthorized:chat").toResponse();
  }

  const chat = await getChatById({ id });

  if (chat?.userId !== session.user.id) {
    return new ChatSDKError("forbidden:chat").toResponse();
  }

  const deletedChat = await deleteChatById({ id });

  return Response.json(deletedChat, { status: 200 });
}
