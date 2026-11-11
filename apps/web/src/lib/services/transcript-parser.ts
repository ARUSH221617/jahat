export interface TranscriptCue {
  id?: string;
  startSecond: number;
  endSecond: number;
  text: string;
}

/**
 * Parses timestamp strings in WebVTT or SRT formats into floating point seconds.
 * Supports:
 * - HH:MM:SS.mmm or HH:MM:SS,mmm
 * - MM:SS.mmm or MM:SS,mmm
 * - SS.mmm
 */
export function parseTimestampToSeconds(timestamp: string): number {
  if (!timestamp) return 0;
  const clean = timestamp.trim().replace(",", ".");
  const parts = clean.split(":");

  if (parts.length === 3) {
    const hours = parseFloat(parts[0]) || 0;
    const minutes = parseFloat(parts[1]) || 0;
    const seconds = parseFloat(parts[2]) || 0;
    return hours * 3600 + minutes * 60 + seconds;
  } else if (parts.length === 2) {
    const minutes = parseFloat(parts[0]) || 0;
    const seconds = parseFloat(parts[1]) || 0;
    return minutes * 60 + seconds;
  } else if (parts.length === 1) {
    return parseFloat(parts[0]) || 0;
  }

  return 0;
}

/**
 * Parses a WebVTT or SRT formatted string into structured cues with precise timestamps.
 */
export function parseTranscript(rawContent: string): TranscriptCue[] {
  if (!rawContent || typeof rawContent !== "string") return [];

  const normalized = rawContent.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");

  const cues: TranscriptCue[] = [];
  let currentId: string | undefined = undefined;
  let currentStart = -1;
  let currentEnd = -1;
  let currentTextLines: string[] = [];

  const timeRegex = /((?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{3})\s*-->\s*((?:\d{1,2}:)?\d{2}:\d{2}[.,]\d{3})/;

  const flushCue = () => {
    if (currentStart >= 0 && currentEnd >= 0) {
      const text = currentTextLines.join(" ").trim();
      if (text.length > 0) {
        cues.push({
          id: currentId,
          startSecond: Math.round(currentStart * 1000) / 1000,
          endSecond: Math.round(currentEnd * 1000) / 1000,
          text,
        });
      }
    }
    currentId = undefined;
    currentStart = -1;
    currentEnd = -1;
    currentTextLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Skip WEBVTT header and NOTE blocks
    if (line === "WEBVTT" || line.startsWith("WEBVTT ") || line.startsWith("NOTE")) {
      continue;
    }

    // Check if line is a timestamp line
    const match = line.match(timeRegex);
    if (match) {
      // If we were already collecting a cue, flush it
      if (currentStart >= 0) {
        flushCue();
      }
      currentStart = parseTimestampToSeconds(match[1]);
      currentEnd = parseTimestampToSeconds(match[2]);
      continue;
    }

    // Empty line indicates cue delimiter
    if (line === "") {
      flushCue();
      continue;
    }

    // If no timing has been set yet, line might be cue ID or index
    if (currentStart < 0) {
      currentId = line;
    } else {
      // Stripping HTML/formatting tags like <v Voice>, <b>, <i>, etc.
      const cleanLine = line.replace(/<[^>]+>/g, "").trim();
      if (cleanLine) {
        currentTextLines.push(cleanLine);
      }
    }
  }

  flushCue();
  return cues;
}
