import { auth } from "@/lib/auth";
import { getCoreApiUrl } from "@/lib/api";
import { guestRegex } from "@/lib/constants";
import { chatId } from "@/app/(student)/learn/chat-types";

const baseHeaders = { "Cache-Control": "private, no-store" };

function parseSseText(chunk: string): string {
  const lines = chunk.split(/\r?\n/);
  let out = "";
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const raw = trimmed.slice(5).trim();
    if (!raw || raw === "[DONE]") continue;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed.text === "string") out += parsed.text;
      else if (typeof parsed.delta === "string") out += parsed.delta;
      else if (typeof parsed.content === "string") out += parsed.content;
      else if (typeof parsed.token === "string") out += parsed.token;
      else if (
        parsed.choices &&
        Array.isArray(parsed.choices) &&
        typeof (parsed.choices[0] as { delta?: { content?: unknown } })?.delta?.content === "string"
      ) {
        out += (parsed.choices[0] as { delta: { content: string } }).delta.content;
      }
    } catch {
      out += raw;
    }
  }
  return out;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const { roomId } = await params;
  const user = (await auth())?.user;
  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return new Response(null, { status: 401, headers: baseHeaders });
  }
  if (!chatId.test(roomId)) {
    return Response.json({ error: "INVALID_ROOM_ID" }, { status: 400, headers: baseHeaders });
  }
  const serviceKey = process.env.INTERNAL_SERVICE_KEY;
  if (!serviceKey) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers: baseHeaders });
  }

  let body: {
    userMessage?: string;
    content?: string;
    assistantMessage?: string;
    messages?: Array<{ role: string; content: string }>;
    type?: string;
    mediaUrl?: string | null;
    fileName?: string | null;
    audioDurationSec?: number | null;
    waveformSamples?: number[] | null;
    fileSizeBytes?: number | null;
    stream?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "INVALID_JSON" }, { status: 400, headers: baseHeaders });
  }

  const userMessage = (body.userMessage ?? body.content ?? "").trim();
  const hasMedia = Boolean(body.mediaUrl);
  if (!userMessage && !hasMedia) {
    return Response.json({ error: "EMPTY_MESSAGE" }, { status: 400, headers: baseHeaders });
  }

  const coreUrl = getCoreApiUrl();
  const authHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Internal-Service-Key": serviceKey,
    "x-user-id": user.id,
    ...(user.role ? { "x-user-role": String(user.role).toUpperCase() } : {}),
    ...(user.name ? { "x-user-name": encodeURIComponent(user.name) } : {}),
  };

  // If caller explicitly supplied assistantMessage or disabled streaming, save the turn directly.
  if (body.stream === false || typeof body.assistantMessage === "string") {
    try {
      const saveRes = await fetch(
        `${coreUrl}/api/v1/chat/rooms/${encodeURIComponent(roomId)}/turn`,
        {
          method: "POST",
          headers: authHeaders,
          body: JSON.stringify({
            userMessage: userMessage || "پیام صوتی",
            assistantMessage: body.assistantMessage ?? "",
            type: body.type || (hasMedia ? "VOICE" : "TEXT"),
            mediaUrl: body.mediaUrl ?? null,
            fileName: body.fileName ?? null,
            audioDurationSec: body.audioDurationSec ?? null,
            waveformSamples: body.waveformSamples ?? null,
            fileSizeBytes: body.fileSizeBytes ?? null,
          }),
          cache: "no-store",
        },
      );
      const data = await saveRes.json().catch(() => ({}));
      return Response.json(data, { status: saveRes.status, headers: baseHeaders });
    } catch {
      return Response.json(
        { error: "TURN_SAVE_FAILED" },
        { status: 502, headers: baseHeaders },
      );
    }
  }

  // Stream AI response from core-api /api/v1/chat/stream and persist completed turn.
  const history = Array.isArray(body.messages) && body.messages.length
    ? body.messages
    : [{ role: "user", content: userMessage || "پیام صوتی" }];

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream({
    async start(controller) {
      let fullAssistantText = "";
      try {
        const upstream = await fetch(`${coreUrl}/api/v1/chat/stream`, {
          method: "POST",
          headers: {
            ...authHeaders,
            Accept: "text/event-stream, application/json, text/plain",
          },
          body: JSON.stringify({
            roomId,
            messages: history,
            stream: true,
          }),
          signal: request.signal,
          cache: "no-store",
        });

        if (!upstream.ok || !upstream.body) {
          controller.enqueue(
            encoder.encode(
              `event: error\ndata: ${JSON.stringify({ error: "سرویس هوش مصنوعی در دسترس نیست." })}\n\n`,
            ),
          );
          controller.close();
          return;
        }

        const reader = upstream.body.getReader();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;

          const events = buffer.split(/\n\n/);
          buffer = events.pop() || "";

          for (const event of events) {
            if (event.startsWith("event: error") || event.includes("\nevent: error")) {
              controller.enqueue(encoder.encode(`${event}\n\n`));
              continue;
            }
            const delta = parseSseText(event);
            if (delta) {
              fullAssistantText += delta;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`),
              );
            }
          }
        }

        if (buffer.trim()) {
          const delta = parseSseText(buffer);
          if (delta) {
            fullAssistantText += delta;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`),
            );
          }
        }

        // Persist completed turn into core-api room history
        let saved: { userMessage?: { id?: string; createdAt?: string }; assistantMessage?: { id?: string; createdAt?: string } } = {};
        try {
          const saveRes = await fetch(
            `${coreUrl}/api/v1/chat/rooms/${encodeURIComponent(roomId)}/turn`,
            {
              method: "POST",
              headers: authHeaders,
              body: JSON.stringify({
                userMessage: userMessage || "پیام صوتی",
                assistantMessage: fullAssistantText.trim(),
                type: body.type || (hasMedia ? "VOICE" : "TEXT"),
                mediaUrl: body.mediaUrl ?? null,
                fileName: body.fileName ?? null,
                audioDurationSec: body.audioDurationSec ?? null,
                waveformSamples: body.waveformSamples ?? null,
                fileSizeBytes: body.fileSizeBytes ?? null,
              }),
              cache: "no-store",
            },
          );
          if (saveRes.ok) {
            saved = await saveRes.json().catch(() => ({}));
          }
        } catch {
          // Non-fatal: still finish stream cleanly
        }

        controller.enqueue(
          encoder.encode(
            `event: done\ndata: ${JSON.stringify({
              text: fullAssistantText,
              userMessageId: saved.userMessage?.id ?? null,
              assistantMessageId: saved.assistantMessage?.id ?? null,
            })}\n\n`,
          ),
        );
      } catch {
        if (!request.signal.aborted) {
          controller.enqueue(
            encoder.encode(
              `event: error\ndata: ${JSON.stringify({ error: "دریافت پاسخ هوشمند متوقف شد." })}\n\n`,
            ),
          );
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-cache, no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
