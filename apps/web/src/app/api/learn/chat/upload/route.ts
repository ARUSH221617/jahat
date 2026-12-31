import { auth } from "@/lib/auth";
import { getCoreApiUrl } from "@/lib/api";
import { guestRegex } from "@/lib/constants";

const headers = { "Cache-Control": "private, no-store" };
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const ALLOWED_MIME_PREFIXES = ["image/", "video/", "audio/"];
const ALLOWED_EXACT_MIMES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "application/zip",
]);

function isAllowedMime(mime: string) {
  const lower = mime.toLowerCase();
  if (ALLOWED_EXACT_MIMES.has(lower)) return true;
  return ALLOWED_MIME_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function classifyAttachment(mime: string): "IMAGE" | "VIDEO" | "AUDIO" | "FILE" {
  const lower = mime.toLowerCase();
  if (lower.startsWith("image/")) return "IMAGE";
  if (lower.startsWith("video/")) return "VIDEO";
  if (lower.startsWith("audio/")) return "AUDIO";
  return "FILE";
}

export async function POST(request: Request) {
  const user = (await auth())?.user;
  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return new Response(null, { status: 401, headers });
  }
  const serviceKey = process.env.INTERNAL_SERVICE_KEY;
  if (!serviceKey) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "فرم بارگذاری نامعتبر است." }, { status: 400, headers });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "فایلی انتخاب نشده است." }, { status: 400, headers });
  }
  if (file.size <= 0) {
    return Response.json({ error: "فایل انتخاب‌شده خالی است." }, { status: 400, headers });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return Response.json(
      { error: "حجم فایل نباید بیشتر از ۲۵ مگابایت باشد." },
      { status: 413, headers },
    );
  }
  const mimeType = file.type || "application/octet-stream";
  if (!isAllowedMime(mimeType)) {
    return Response.json(
      { error: "نوع فایل انتخاب‌شده مجاز نیست." },
      { status: 415, headers },
    );
  }

  const outbound = new FormData();
  outbound.append("file", file, file.name);

  try {
    const res = await fetch(`${getCoreApiUrl()}/api/v1/chat/upload`, {
      method: "POST",
      headers: {
        "X-Internal-Service-Key": serviceKey,
        "x-user-id": user.id,
        ...(user.role ? { "x-user-role": String(user.role).toUpperCase() } : {}),
      },
      body: outbound,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return Response.json(
        { error: data?.error || "بارگذاری فایل ناموفق بود." },
        { status: res.status === 413 ? 413 : res.status >= 400 && res.status < 500 ? res.status : 502, headers },
      );
    }

    const mediaUrl = data.mediaUrl || data.url;
    const isVoice = form.get("kind") === "voice";
    return Response.json(
      {
        success: true,
        url: mediaUrl,
        mediaUrl,
        filename: data.filename || file.name,
        originalName: file.name,
        mimeType,
        size: data.size ?? file.size,
        attachmentType: isVoice ? "VOICE" : classifyAttachment(mimeType),
      },
      { status: 201, headers },
    );
  } catch {
    return Response.json(
      { error: "ارتباط با سرور فایل برقرار نشد." },
      { status: 502, headers },
    );
  }
}
