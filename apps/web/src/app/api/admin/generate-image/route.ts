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

  const { prompt, size, quality, outputFormat, referenceImage, editInstruction, model } = body;
  if (!prompt || typeof prompt !== "string") {
    return Response.json({ error: "prompt is required" }, { status: 400 });
  }

  const effectiveSize =
    typeof size === "string" && size.trim().length > 0 ? size.trim() : "16:9";
  const effectiveQuality =
    typeof quality === "string" && quality.trim().length > 0 ? quality.trim() : undefined;
  const effectiveOutputFormat =
    typeof outputFormat === "string" && outputFormat.trim().length > 0
      ? outputFormat.trim()
      : undefined;
  const effectiveReferenceImage =
    typeof referenceImage === "string" && referenceImage.trim().length > 0
      ? referenceImage.trim()
      : undefined;
  const effectiveEditInstruction =
    typeof editInstruction === "string" && editInstruction.trim().length > 0
      ? editInstruction.trim()
      : undefined;
  const effectiveModel =
    typeof model === "string" && model.trim().length > 0 ? model.trim() : undefined;

  try {
    const imageUrl = await generateImage({
      prompt,
      size: effectiveSize,
      ...(effectiveQuality ? { quality: effectiveQuality } : {}),
      ...(effectiveOutputFormat ? { outputFormat: effectiveOutputFormat } : {}),
      ...(effectiveReferenceImage ? { referenceImage: effectiveReferenceImage } : {}),
      ...(effectiveEditInstruction ? { editInstruction: effectiveEditInstruction } : {}),
      ...(effectiveModel ? { model: effectiveModel } : {}),
    });
    return Response.json({ success: true, url: imageUrl });
  } catch (error: any) {
    console.error("AI image generation error:", error);
    return Response.json({ error: error.message || "Failed to generate image" }, { status: 500 });
  }
}



