import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getCoreApiUrl } from "@/lib/api";

const INTERNAL_SERVICE_KEY = process.env.INTERNAL_SERVICE_KEY || "";

/**
 * Real physical PostgreSQL backup download endpoint.
 * Streams the verified `.sql.gz` archive from S3/MinIO via Core API.
 * Never falls back to local disk or synthetic SQL stubs.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { success: false, error: "عدم احراز هویت برای دانلود فایل پشتیبان" },
        { status: 401 }
      );
    }

    const role = session.user.role?.toUpperCase() || "";

    const canDownload =
      (await hasPermission(role, "backups.restore")) ||
      (await hasPermission(role, "backups.create")) ||
      (await hasPermission(role, "settings.access"));

    if (!canDownload) {
      return NextResponse.json(
        { success: false, error: "عدم دسترسی برای دانلود فایل پشتیبان" },
        { status: 403 }
      );
    }

    const rawId = request.nextUrl.searchParams.get("id");
    if (!rawId) {
      return NextResponse.json(
        { success: false, error: "پارامتر id الزامی است." },
        { status: 400 }
      );
    }

    const sanitizedId = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!sanitizedId || sanitizedId !== rawId) {
      return NextResponse.json(
        { success: false, error: "فرمت شناسه پشتیبان نامعتبر است." },
        { status: 400 }
      );
    }

    const headers: Record<string, string> = {
      Accept: "application/gzip, application/json",
    };

    if (INTERNAL_SERVICE_KEY) {
      headers["X-Internal-Service-Key"] = INTERNAL_SERVICE_KEY;
    }
    if (session.user.id) {
      headers["x-user-id"] = session.user.id;
    }
    if (role) {
      headers["x-user-role"] = role;
    }
    if (session.user.mobile) {
      headers["x-user-mobile"] = session.user.mobile;
    }
    if (session.user.name) {
      headers["x-user-name"] = encodeURIComponent(session.user.name);
    }

    const accessToken = (session as any)?.accessToken as string | undefined;
    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }

    const upstream = await fetch(
      `${getCoreApiUrl()}/api/v1/admin/backups/${encodeURIComponent(sanitizedId)}/download`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      }
    );

    if (!upstream.ok) {
      let errorPayload: Record<string, unknown> = {
        success: false,
        error: `خطای سرور پشتیبان (${upstream.status})`,
      };
      try {
        const text = await upstream.text();
        if (text) {
          const parsed = JSON.parse(text);
          errorPayload = {
            success: false,
            error:
              (parsed.error as string) ||
              (parsed.message as string) ||
              `خطای سرور پشتیبان (${upstream.status})`,
            ...parsed,
          };
        }
      } catch {
        // Keep structured fallback message above
      }
      return NextResponse.json(errorPayload, { status: upstream.status });
    }

    if (!upstream.body) {
      return NextResponse.json(
        { success: false, error: "جریان داده فایل پشتیبان از سرور دریافت نشد." },
        { status: 502 }
      );
    }

    const responseHeaders = new Headers();
    responseHeaders.set(
      "Content-Type",
      upstream.headers.get("content-type") || "application/gzip"
    );
    responseHeaders.set(
      "Content-Disposition",
      upstream.headers.get("content-disposition") ||
        `attachment; filename="${sanitizedId}.sql.gz"`
    );
    responseHeaders.set("Cache-Control", "no-store, no-cache, must-revalidate");
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) {
      responseHeaders.set("Content-Length", contentLength);
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error("Backup download route error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "ارتباط با سرویس پشتیبان‌گیری جهت دانلود برقرار نشد.",
        message: error?.message,
      },
      { status: 502 }
    );
  }
}
