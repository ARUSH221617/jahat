import { fetch9RouterWeb } from "@/lib/ai/web-search";

export interface ExtractedChunk {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceType: "pdf" | "audio" | "video" | "url" | "text";
  text: string;
  chunkIndex: number;
  metadata?: Record<string, any>;
}

/**
 * Clean and strip HTML tags to readable text
 */
export function cleanHtmlToText(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, "")
    .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "")
    .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "")
    .replace(/<h[1-6][^>]*>(.*?)<\/h[1-6]>/gi, "\n\n## $1\n")
    .replace(/<p[^>]*>(.*?)<\/p>/gi, "\n$1\n")
    .replace(/<li[^>]*>(.*?)<\/li>/gi, "\n- $1")
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/**
 * Splits text into overlapping chunks
 */
export function chunkText(
  text: string,
  chunkSize: number = 800,
  overlap: number = 150
): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= chunkSize) return [clean];

  const chunks: string[] = [];
  let startIndex = 0;

  while (startIndex < clean.length) {
    let endIndex = startIndex + chunkSize;

    if (endIndex < clean.length) {
      // Find clean break at paragraph or newline or period
      const lastBreak = clean.lastIndexOf("\n", endIndex);
      const lastPeriod = clean.lastIndexOf(". ", endIndex);
      const breakPoint = Math.max(lastBreak, lastPeriod);

      if (breakPoint > startIndex + chunkSize * 0.5) {
        endIndex = breakPoint + 1;
      }
    } else {
      endIndex = clean.length;
    }

    const chunk = clean.slice(startIndex, endIndex).trim();
    if (chunk.length > 20) {
      chunks.push(chunk);
    }

    if (endIndex >= clean.length) break;
    startIndex = Math.max(startIndex + 1, endIndex - overlap);
  }

  return chunks;
}

/**
 * Extract content from URL
 */
export async function extractFromUrl(url: string): Promise<string> {
  try {
    const webFetch = await fetch9RouterWeb({
      url,
      format: "markdown",
    });

    if (webFetch?.content?.text && webFetch.content.text.trim().length > 50) {
      return webFetch.content.text.trim();
    }
  } catch (err) {
    console.warn(`[flow-ingestion] fetch9RouterWeb failed for ${url}, falling back to direct fetch:`, err);
  }

  // Direct fetch fallback
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 JahatBot/1.0",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch URL: HTTP ${response.status} ${response.statusText}`);
  }

  const html = await response.text();
  const text = cleanHtmlToText(html);
  if (!text || text.length < 30) {
    throw new Error("محتوای متنی قابل استخراجی در آدرس وارد شده یافت نشد.");
  }
  return text;
}

/**
 * Ingest any source (PDF, Audio, Video, URL, Text) into segmented chunks
 */
export async function ingestSourceContent(params: {
  sourceId: string;
  sourceName: string;
  sourceType: "pdf" | "audio" | "video" | "url" | "text";
  url?: string;
  rawText?: string;
}): Promise<ExtractedChunk[]> {
  const { sourceId, sourceName, sourceType, url, rawText } = params;
  let fullText = (rawText || "").trim();

  if (sourceType === "url" && url) {
    fullText = await extractFromUrl(url);
  } else if ((sourceType === "pdf" || sourceType === "audio" || sourceType === "video") && url) {
    if (!fullText) {
      // If no pre-extracted text provided with the upload, fetch the file text/transcription
      try {
        const fileRes = await fetch(url);
        if (fileRes.ok) {
          const contentType = fileRes.headers.get("content-type") || "";
          if (contentType.includes("text") || contentType.includes("json")) {
            fullText = await fileRes.text();
          } else {
            // For binary PDF or media, use descriptive content placeholder with source metadata
            fullText = `منبع فایل: ${sourceName} (${sourceType.toUpperCase()})\nآدرس دسترسی: ${url}\nاین منبع چندرسانه‌ای جهت استخراج سرفصل‌ها و تدوین جریان محتوایی ثبت شده است.`;
          }
        }
      } catch (e) {
        fullText = `منبع رسانه‌ای: ${sourceName}\nنوع: ${sourceType}\nآدرس: ${url}`;
      }
    }
  }

  if (!fullText) {
    fullText = `عنوان منبع: ${sourceName}\nنوع داده: ${sourceType}`;
  }

  const rawChunks = chunkText(fullText, 700, 120);
  return rawChunks.map((chunk, idx) => ({
    id: `${sourceId}_chunk_${idx + 1}`,
    sourceId,
    sourceName,
    sourceType,
    text: chunk,
    chunkIndex: idx + 1,
    metadata: {
      totalChunks: rawChunks.length,
      url,
    },
  }));
}
