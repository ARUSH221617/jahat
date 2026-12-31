import { proxyCoreMedia } from "@/lib/proxy-core-media";

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  return proxyCoreMedia(request, "images", path);
}
