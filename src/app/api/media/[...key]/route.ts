import { s3Get } from "@/lib/s3-storage";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ key: string[] }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 });
    }

    const params = await props.params;
    if (!params.key || params.key.length === 0) {
      return new NextResponse("Key is required", { status: 400 });
    }

    const key = params.key.join("/");

    // Dynamic Guard: Check if file has a user ID prefix.
    // If it has multiple path segments and the first segment length matches user ID structure (e.g., starts with 'c' for cuid, or uuid),
    // we verify that the current user owns it, or is an admin.
    if (params.key.length > 1) {
      const prefix = params.key[0];
      const isOwner = prefix === session.user.id;
      const isAdmin = session.user.role === "admin" || session.user.role === "ADMIN";
      
      // Let's verify if the first segment looks like a user ID (cuid usually starts with 'c' and is length 25, or uuid has length 36).
      const looksLikeUserId = (prefix.startsWith("c") && prefix.length === 25) || prefix.length === 36;
      
      if (looksLikeUserId && !isOwner && !isAdmin) {
        return new NextResponse("Forbidden", { status: 403 });
      }
    }

    try {
      const s3Response = await s3Get(key);

      if (!s3Response.Body) {
        return new NextResponse("Not Found", { status: 404 });
      }

      const responseHeaders = new Headers();
      responseHeaders.set("Content-Type", s3Response.ContentType || "application/octet-stream");
      if (s3Response.ContentLength) {
        responseHeaders.set("Content-Length", s3Response.ContentLength.toString());
      }
      responseHeaders.set("Cache-Control", "public, max-age=31536000, immutable");

      return new Response(s3Response.Body as any, {
        status: 200,
        headers: responseHeaders,
      });
    } catch (s3Error: any) {
      if (s3Error.name === "NoSuchKey" || s3Error.$metadata?.httpStatusCode === 404) {
        return new NextResponse("Not Found", { status: 404 });
      }
      console.error("Error fetching object from S3:", s3Error);
      return new NextResponse("Internal Server Error", { status: 500 });
    }
  } catch (error) {
    console.error("Error processing media request:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
