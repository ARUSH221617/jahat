import { auth } from "@/lib/auth";
import { coreApiFetch } from "@/lib/api";
import { guestRegex } from "@/lib/constants";
import type { LookupUser } from "@/app/(student)/learn/chat-types";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const user = (await auth())?.user;
  if (
    !user?.id ||
    user.role === "guest" ||
    (user.mobile && guestRegex.test(user.mobile))
  ) {
    return new Response(null, { status: 401, headers });
  }
  if (!process.env.INTERNAL_SERVICE_KEY) {
    return Response.json({ error: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
  }

  const { searchParams } = new URL(request.url);
  const phone = (searchParams.get("phone") || searchParams.get("mobile") || "").trim();
  if (!phone) {
    return Response.json(
      { error: "شماره تلفن را وارد کن." },
      { status: 400, headers },
    );
  }

  try {
    const data = await coreApiFetch<{ user: LookupUser }>(
      `/api/v1/chat/users/lookup?phone=${encodeURIComponent(phone)}`,
      {
        forwardAuth: false,
        headers: { "x-user-id": user.id },
        cache: "no-store",
      },
    );
    return Response.json({ user: data.user }, { headers });
  } catch (error) {
    const err = error as { status?: number; message?: string; data?: { message?: string } };
    const message =
      err.data?.message ||
      (err.status === 404
        ? "کاربری با این شماره یافت نشد."
        : err.status === 400
          ? "شماره تلفن نامعتبر است."
          : "جستجو انجام نشد.");
    return Response.json(
      { error: message },
      {
        status:
          err.status === 400 || err.status === 404 || err.status === 401 || err.status === 403
            ? err.status
            : 502,
        headers,
      },
    );
  }
}
