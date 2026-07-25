import { s3Get } from "@/lib/s3-storage";
import { NextRequest, NextResponse } from "next/server";
export async function GET(
  request: NextRequest,
  props: { params: Promise<{ key: string[] }> },
) {
  try {
    const params = await props.params;
    if (!params.key || params.key.length === 0) {
      return new NextResponse("Key is required", { status: 400 });
    }

    const key = params.key.join("/");

    try {
      const s3Response = await s3Get(key);

      if (!s3Response.Body) {
        return new NextResponse("Not Found", { status: 404 });
      }

      const responseHeaders = new Headers();
      responseHeaders.set(
        "Content-Type",
        s3Response.ContentType || "application/octet-stream",
      );
      if (s3Response.ContentLength) {
        responseHeaders.set(
          "Content-Length",
          s3Response.ContentLength.toString(),
        );
      }
      responseHeaders.set(
        "Cache-Control",
        "public, max-age=31536000, immutable",
      );

      return new Response(s3Response.Body as any, {
        status: 200,
        headers: responseHeaders,
      });
    } catch (s3Error: any) {
      if (
        s3Error.name === "NoSuchKey" ||
        s3Error.$metadata?.httpStatusCode === 404
      ) {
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
