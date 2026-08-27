import { generateImage } from "@/lib/ai/generate-image";

export async function POST(req: Request) {
  const userRole = (req.headers.get("x-user-role") || "").toUpperCase();
  if (userRole !== "ADMIN" && userRole !== "SUPER_WRITER" && userRole !== "WRITER") {
    return Response.json({ error: "Unauthorized: Staff access required" }, { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { prompt } = body;
  if (!prompt || typeof prompt !== "string") {
    return Response.json({ error: "prompt is required" }, { status: 400 });
  }

  try {
    const imageUrl = await generateImage(prompt);
    return Response.json({ success: true, url: imageUrl });
  } catch (error: any) {
    console.error("AI image generation error:", error);
    return Response.json({ error: error.message || "Failed to generate image" }, { status: 500 });
  }
}



