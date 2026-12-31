import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function normalizeTagSlug(input: string): string {
  return input
    .trim()
    .replace(/^#+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06FF]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}

export async function GET(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tags = await db.productTag.findMany({
      orderBy: { name: "asc" },
    });

    return NextResponse.json(tags);
  } catch (error) {
    console.error("[PRODUCT_TAGS_GET]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    let userRole = request.headers.get("x-user-role");
    if (!userRole) {
      const session = await auth();
      userRole = session?.user?.role || null;
    }

    if (!userRole) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name: rawName, slug: rawSlug } = body;

    const cleanName = typeof rawName === "string" ? rawName.trim().replace(/^#+/, "").trim() : "";
    if (!cleanName) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const slug =
      typeof rawSlug === "string" && rawSlug.trim() !== ""
        ? normalizeTagSlug(rawSlug)
        : normalizeTagSlug(cleanName);

    const existing = await db.productTag.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json(existing);
    }

    const tag = await db.productTag.create({
      data: { name: cleanName, slug },
    });

    return NextResponse.json(tag, { status: 201 });
  } catch (error: any) {
    if (error?.code === "P2002") {
      const existing = await db.productTag.findFirst({
        orderBy: { name: "asc" },
      });
      if (existing) return NextResponse.json(existing);
    }
    console.error("[PRODUCT_TAGS_POST]", error);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
