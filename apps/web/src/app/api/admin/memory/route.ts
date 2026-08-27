import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "ALL";

    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { content: { contains: search, mode: "insensitive" } },
        { tags: { contains: search, mode: "insensitive" } },
      ];
    }
    if (status !== "ALL") {
      where.vectorStatus = status;
    }

    const memories = await db.brandMemory.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(memories);
  } catch (error: any) {
    console.error("Error fetching memories:", error);
    return NextResponse.json({ error: "Failed to fetch memories" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { title, url, content, tags } = body;

    if (!title || !content || !tags) {
      return NextResponse.json(
        { error: "Title, content, and tags are required" },
        { status: 400 }
      );
    }

    const memory = await db.brandMemory.create({
      data: {
        title: title.trim(),
        url: url?.trim() || null,
        content: content.trim(),
        tags: tags.trim(),
        vectorStatus: "PENDING",
      },
    });

    return NextResponse.json(memory, { status: 201 });
  } catch (error: any) {
    console.error("Error creating memory:", error);
    return NextResponse.json({ error: "Failed to create memory" }, { status: 500 });
  }
}
