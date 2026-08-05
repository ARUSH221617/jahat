import { NextResponse } from "next/server";
import { z } from "zod";
import { put } from "@vercel/blob";

import { auth } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

// Support images, audio, video, pdf, zip, text, etc.
const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= 20 * 1024 * 1024, {
      message: "File size should be less than 20MB",
    })
    .refine(
      (file) => {
        const allowedPrefixes = [
          "image/",
          "audio/",
          "video/",
          "application/pdf",
          "application/zip",
          "application/x-zip-compressed",
          "application/x-rar-compressed",
          "application/x-7z-compressed",
          "text/",
        ];
        return allowedPrefixes.some((prefix) => file.type.startsWith(prefix));
      },
      {
        message: "File type not supported (allowed: images, audio, video, pdf, zip, text)",
      }
    ),
});

export async function POST(request: Request) {
  const session = await auth();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (request.body === null) {
    return new Response("Request body is empty", { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as Blob;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const validatedFile = FileSchema.safeParse({ file });

    if (!validatedFile.success) {
      const errorMessage = validatedFile.error.issues
        .map((error) => error.message)
        .join(", ");

      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    // Get filename from formData since Blob doesn't have name property
    const filename = (formData.get("file") as File).name;

    try {
      const fileBuffer = await file.arrayBuffer();
      const settings = await getSettings(["BLOB_STORE_ID", "BLOB_READ_WRITE_TOKEN"]);
      
      const putOptions: any = {
        access: "public",
      };
      if (settings.BLOB_STORE_ID) {
        putOptions.storeId = settings.BLOB_STORE_ID;
      }
      if (settings.BLOB_READ_WRITE_TOKEN) {
        putOptions.token = settings.BLOB_READ_WRITE_TOKEN;
      }

      const data = await put(filename, fileBuffer, putOptions);

      // Maintain structure expected by chat client: { url, pathname, contentType }
      return NextResponse.json({
        url: data.url,
        pathname: data.pathname,
        contentType: file.type,
      });
    } catch (error) {
      console.error("Vercel Blob upload failed in chat route:", error);
      return NextResponse.json({ error: "Upload failed" }, { status: 500 });
    }
  } catch (_error) {
    return NextResponse.json(
      { error: "Failed to process request" },
      { status: 500 }
    );
  }
}
