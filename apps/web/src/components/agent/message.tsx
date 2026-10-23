"use client";
import type { UseChatHelpers } from "@ai-sdk/react";
import equal from "fast-deep-equal";
import { memo, useState } from "react";
import type { Vote } from "@prisma/client";
import type { ChatMessage } from "@/lib/types";
import { cn, getTextDirection, sanitizeText } from "@/lib/utils";
import { useDataStream } from "./data-stream-provider";
import { DocumentToolResult } from "./document";
import { DocumentPreview } from "./document-preview";
import { MessageContent } from "./elements/message";
import { Response } from "./elements/response";
import {
  MUTATING_ADMIN_TOOLS,
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "./elements/tool";
import { CodeBlock } from "./elements/code-block";
import { SparklesIcon } from "./icons";
import { MessageActions } from "./message-actions";
import { MessageEditor } from "./message-editor";
import { MessageReasoning } from "./message-reasoning";
import { PreviewAttachment } from "./preview-attachment";
import { Weather } from "./weather";

const PurePreviewMessage = ({
  chatId,
  message,
  vote,
  isLoading,
  setMessages,
  regenerate,
  isReadonly,
  requiresScrollPadding: _requiresScrollPadding,
}: {
  chatId: string;
  message: ChatMessage;
  vote: Vote | undefined;
  isLoading: boolean;
  setMessages: UseChatHelpers<ChatMessage>["setMessages"];
  regenerate: UseChatHelpers<ChatMessage>["regenerate"];
  isReadonly: boolean;
  requiresScrollPadding: boolean;
}) => {
  const [mode, setMode] = useState<"view" | "edit">("view");

  const attachmentsFromMessage = [
    ...(message.parts?.filter((part) => part.type === "file") ?? []),
    ...((message as any).attachments?.filter((att: any) => att?.url)?.map((att: any) => ({
      type: "file",
      url: att.url,
      filename: att.name || "attachment",
      mediaType: att.type === "VOICE" ? "audio/m4a" : "application/octet-stream",
    })) ?? []),
  ];

  const hasDisplayableParts = message.parts?.some((part: any) => {
    if (part.type === "reasoning" && part.text?.trim().length > 0) return true;
    if (part.type === "text" || (!part.type && ("text" in part || "content" in part))) {
      const text = ((part as any).text ?? (part as any).content ?? "") as string;
      return text.trim().length > 0;
    }
    if (typeof part.type === "string" && (part.type.startsWith("tool-") || part.type.startsWith("dynamic-tool"))) {
      return true;
    }
    return false;
  });

  useDataStream();

  return (
    <div
      className="group/message fade-in w-full animate-in duration-200"
      data-role={message.role}
      data-testid={`message-${message.role}`}
      dir="rtl"
    >
      <div
        className={cn("flex w-full items-start gap-2 md:gap-3", {
          "justify-end": message.role === "user" && mode !== "edit",
          "justify-start": message.role === "assistant",
        })}
      >
        {message.role === "assistant" && (
          <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border">
            <SparklesIcon size={14} />
          </div>
        )}

        <div
          className={cn("min-w-0 flex flex-col", {
            "gap-2 md:gap-4": message.parts?.some(
              (p: any) => (p.type === "text" || !p.type) && (p.text || p.content)?.trim()
            ),
            "w-full":
              (message.role === "assistant" &&
                message.parts?.some(
                  (p: any) => (p.type === "text" || !p.type) && (p.text || p.content)?.trim()
                )) ||
              mode === "edit",
            "max-w-[calc(100%-2.5rem)] sm:max-w-[80%]":
              message.role === "user" && mode !== "edit",
          })}
        >
          {attachmentsFromMessage.length > 0 && (
            <div
              className="flex flex-row justify-end gap-2"
              data-testid={"message-attachments"}
            >
              {attachmentsFromMessage.map((attachment) => (
                <PreviewAttachment
                  attachment={{
                    name: attachment.filename ?? "file",
                    contentType: attachment.mediaType,
                    url: attachment.url,
                  }}
                  key={attachment.url}
                />
              ))}
            </div>
          )}

          {message.parts?.map((part, index) => {
            const { type } = part;
            const key = `message-${message.id}-part-${index}`;

            if (type === "reasoning" && part.text?.trim().length > 0) {
              return (
                <MessageReasoning
                  isLoading={isLoading}
                  key={key}
                  reasoning={part.text}
                />
              );
            }

            if (type === "text" || (!type && ("text" in part || "content" in part))) {
              const textContent = ((part as any).text ?? (part as any).content ?? "") as string;
              const textDir = getTextDirection(textContent);
              if (mode === "view") {
                return (
                  <div key={key}>
                    <MessageContent
                      className={cn({
                        "w-fit wrap-break-word rounded-2xl px-3 py-2 text-white":
                          message.role === "user",
                        "text-right": message.role === "user" && textDir === "rtl",
                        "text-left": message.role === "user" && textDir === "ltr",
                        "bg-transparent px-0 py-0 text-start":
                          message.role === "assistant",
                      })}
                      data-testid="message-content"
                      dir={message.role === "user" ? textDir : "auto"}
                      style={
                        message.role === "user"
                          ? { backgroundColor: "#006cff" }
                          : undefined
                      }
                    >
                      <Response>{sanitizeText(textContent)}</Response>
                    </MessageContent>
                  </div>
                );
              }

              if (mode === "edit") {
                return (
                  <div
                    className="flex w-full flex-row items-start gap-3"
                    key={key}
                  >
                    {message.role === "assistant" && <div className="size-8" />}
                    <div className="min-w-0 flex-1">
                      <MessageEditor
                        key={message.id}
                        message={message}
                        regenerate={regenerate}
                        setMessages={setMessages}
                        setMode={setMode}
                      />
                    </div>
                  </div>
                );
              }
            }

            if (type === "tool-getWeather") {
              const { toolCallId, state } = part;

              return (
                <Tool defaultOpen={true} key={toolCallId}>
                  <ToolHeader state={state} type="tool-getWeather" />
                  <ToolContent>
                    {state === "input-available" && (
                      <ToolInput input={part.input} />
                    )}
                    {state === "output-available" && (
                      <ToolOutput
                        errorText={undefined}
                        output={<Weather weatherAtLocation={part.output} />}
                      />
                    )}
                  </ToolContent>
                </Tool>
              );
            }

            if (type === "tool-createDocument") {
              const { toolCallId } = part;

              if (part.output && "error" in part.output) {
                return (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                    key={toolCallId}
                  >
                    Error creating document: {String(part.output.error)}
                  </div>
                );
              }

              return (
                <DocumentPreview
                  isReadonly={isReadonly}
                  key={toolCallId}
                  result={part.output}
                />
              );
            }

            if (type === "tool-updateDocument") {
              const { toolCallId } = part;

              if (part.output && "error" in part.output) {
                return (
                  <div
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-500 dark:bg-red-950/50"
                    key={toolCallId}
                  >
                    Error updating document: {String(part.output.error)}
                  </div>
                );
              }

              return (
                <div className="relative" key={toolCallId}>
                  <DocumentPreview
                    args={{ ...part.output, isUpdate: true }}
                    isReadonly={isReadonly}
                    result={part.output}
                  />
                </div>
              );
            }

            if (type === "tool-requestSuggestions") {
              const { toolCallId, state } = part;

              return (
                <Tool defaultOpen={true} key={toolCallId}>
                  <ToolHeader state={state} type="tool-requestSuggestions" />
                  <ToolContent>
                    {state === "input-available" && (
                      <ToolInput input={part.input} />
                    )}
                    {state === "output-available" && (
                      <ToolOutput
                        errorText={undefined}
                        output={
                          "error" in part.output ? (
                            <div className="rounded border p-2 text-red-500">
                              Error: {String(part.output.error)}
                            </div>
                          ) : (
                            <DocumentToolResult
                              isReadonly={isReadonly}
                              result={part.output as any}
                              type="request-suggestions"
                            />
                          )
                        }
                      />
                    )}
                  </ToolContent>
                </Tool>
              );
            }

            // Universal Tool Call Visualizer for Admin & MCP Tools
            if (typeof type === "string" && (type.startsWith("tool-") || type.startsWith("dynamic-tool"))) {
              const toolPart = part as any;
              const { toolCallId, state, input, output, errorText } = toolPart;
              const rawToolName = type.replace(/^tool-/, "");
              const isMutating = MUTATING_ADMIN_TOOLS.has(rawToolName);

              return (
                <Tool defaultOpen={true} key={toolCallId || key}>
                  <ToolHeader state={state} type={type as any} />
                  <ToolContent>
                    {isMutating && (
                      <div className="mx-4 mt-3 mb-1 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
                        <div className="font-semibold flex items-center gap-1.5">
                          <span>عملیات مدیریتی سیستم</span>
                        </div>
                        <p className="mt-1 text-muted-foreground">
                          این ابزار تغییراتی بر روی پایگاه‌داده مؤسسه اعمال می‌کند.
                        </p>
                      </div>
                    )}
                    {(state === "input-available" || state === "output-available") && input && (
                      <ToolInput input={input} />
                    )}
                    {state === "output-available" && (output || errorText) && (
                      <ToolOutput
                        errorText={errorText}
                        output={
                          typeof output === "object" ? (
                            <CodeBlock
                              code={JSON.stringify(output, null, 2)}
                              language="json"
                            />
                          ) : (
                            <div className="p-3 text-start">{String(output)}</div>
                          )
                        }
                      />
                    )}
                  </ToolContent>
                </Tool>
              );
            }

            return null;
          })}

          {!hasDisplayableParts && message.role === "assistant" && !isLoading && (
            <div className="py-1 text-sm italic text-muted-foreground">
              پاسخی از مدل دریافت نشد یا ارتباط متوقف شده است.
            </div>
          )}

          {!isReadonly && mode !== "edit" && (
            <MessageActions
              chatId={chatId}
              isLoading={isLoading}
              key={`action-${message.id}`}
              message={message}
              regenerate={regenerate}
              setMode={setMode}
              vote={vote}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export const PreviewMessage = memo(
  PurePreviewMessage,
  (prevProps, nextProps) => {
    if (prevProps.isLoading !== nextProps.isLoading) {
      return false;
    }
    if (prevProps.message.id !== nextProps.message.id) {
      return false;
    }
    if (prevProps.requiresScrollPadding !== nextProps.requiresScrollPadding) {
      return false;
    }
    if (!equal(prevProps.message.parts, nextProps.message.parts)) {
      return false;
    }
    if (!equal(prevProps.vote, nextProps.vote)) {
      return false;
    }

    return false;
  }
);

export const ThinkingMessage = () => {
  return (
    <div
      className="group/message fade-in w-full animate-in duration-300"
      data-role="assistant"
      data-testid="message-assistant-loading"
      dir="rtl"
    >
      <div className="flex items-start justify-start gap-3">
        <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border">
          <div className="animate-pulse">
            <SparklesIcon size={14} />
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 md:gap-4">
          <div className="flex items-center gap-1.5 p-0 text-muted-foreground text-sm">
            <span className="animate-pulse">در حال تفکر</span>
            <span className="inline-flex">
              <span className="animate-bounce [animation-delay:0ms]">.</span>
              <span className="animate-bounce [animation-delay:150ms]">.</span>
              <span className="animate-bounce [animation-delay:300ms]">.</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
