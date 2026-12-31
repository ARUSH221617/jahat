import { getCoreApiUrl } from "@/lib/api";

function sniffAudioMime(head: Uint8Array): string | null {
  if (head.length < 4) return null;
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    return "audio/webm";
  }
  if (head[0] === 0x4f && head[1] === 0x67 && head[2] === 0x67 && head[3] === 0x53) {
    return "audio/ogg";
  }
  if (head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46) {
    return "audio/wav";
  }
  if (
    (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) ||
    (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)
  ) {
    return "audio/mpeg";
  }
  if (
    head.length >= 8 &&
    head[4] === 0x66 &&
    head[5] === 0x74 &&
    head[6] === 0x79 &&
    head[7] === 0x70
  ) {
    return "audio/mp4";
  }
  return null;
}

export async function proxyCoreMedia(
  request: Request,
  kind: "images" | "audio",
  segments: string[],
): Promise<Response> {
  const filename = segments.at(-1) ?? "";
  if (!filename || filename === "." || filename === ".." || /[/\\]/.test(filename)) {
    return new Response("Not found", { status: 404 });
  }

  const upstreamUrl = `${getCoreApiUrl()}/api/v1/${kind}/${encodeURIComponent(filename)}`;
  const forwardHeaders = new Headers();
  const range = request.headers.get("range");
  if (range) forwardHeaders.set("range", range);

  try {
    const res = await fetch(upstreamUrl, {
      method: "GET",
      headers: forwardHeaders,
      cache: "no-store",
    });

    if (!res.ok) {
      return new Response(res.status === 404 ? "Not found" : "Upstream error", {
        status: res.status,
      });
    }

    const headers = new Headers();
    const passthrough = [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "content-security-policy",
      "x-content-type-options",
    ];
    for (const key of passthrough) {
      const val = res.headers.get(key);
      if (val) headers.set(key, val);
    }
    if (
      kind === "audio" &&
      filename.toLowerCase().endsWith(".webm") &&
      headers.get("content-type")?.toLowerCase().startsWith("video/webm")
    ) {
      headers.set("content-type", "audio/webm");
    }
    headers.set("Cache-Control", "private, max-age=3600");

    const contentRange = headers.get("content-range") || "";
    const startsAtZero =
      res.status === 200 || /^bytes\s+0-/i.test(contentRange);

    if (kind === "audio" && startsAtZero && res.body) {
      const reader = res.body.getReader();
      const first = await reader.read();
      if (first.value && first.value.length >= 4) {
        const sniffed = sniffAudioMime(first.value);
        if (sniffed) headers.set("content-type", sniffed);
      }
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          if (!first.done && first.value) controller.enqueue(first.value);
          if (first.done) controller.close();
        },
        async pull(controller) {
          const next = await reader.read();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        },
        cancel(reason) {
          return reader.cancel(reason);
        },
      });
      return new Response(stream, {
        status: res.status,
        headers,
      });
    }

    return new Response(res.body, {
      status: res.status,
      headers,
    });
  } catch {
    return new Response("Bad gateway", { status: 502 });
  }
}
