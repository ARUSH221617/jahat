import { auth } from "@/lib/auth";
import { getSetting } from "@/lib/settings";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  const isAdmin = session?.user?.role === "admin" || session?.user?.role === "ADMIN";
  if (!session || !isAdmin) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const apiKey = await getSetting("OPENROUTER_API_KEY");
    const response = await fetch("https://openrouter.ai/api/v1/models", {
      headers: {
        "Authorization": `Bearer ${apiKey || ""}`,
      },
    });

    if (!response.ok) {
      throw new Error(`OpenRouter API error: ${response.statusText}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to fetch OpenRouter models:", error);
    return new NextResponse("Failed to fetch models", { status: 500 });
  }
}
